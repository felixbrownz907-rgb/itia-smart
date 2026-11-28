
import "dotenv/config";
import { supabase } from "./supabase.js";
import {
  mkdtemp,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { spawn } from "node:child_process";

const BUCKET = "itia-media";
const WORKER_ID = "itia-media-worker-01";
const POLL_INTERVAL = 10000;

type ProcessingJob = {
  id: string;
  media_asset_id: string;
  job_type: string;
  input_storage_path: string;
  attempt_count: number;
};

type MediaAsset = {
  id: string;
  storage_path: string;
  duration_seconds: number;
  title: string;
  rights_status: string;
  verified_at: string | null;
};

type ProcessingProfile = {
  profile_name: string;
  width: number;
  height: number;
  video_bitrate_kbps: number;
  audio_bitrate_kbps: number;
};

function runFFmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const process = spawn("ffmpeg", args, {
      stdio: ["ignore", "ignore", "pipe"],
    });

    let errorOutput = "";

    process.stderr.on("data", (chunk) => {
      errorOutput += chunk.toString();
    });

    process.on("error", reject);

    process.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `FFmpeg exited with code ${code}: ${errorOutput.slice(-3000)}`
          )
        );
      }
    });
  });
}

async function uploadDirectory(
  localDirectory: string,
  storagePrefix: string
): Promise<void> {
  const entries = await readdir(localDirectory, {
    withFileTypes: true,
  });

  for (const entry of entries) {
    const localPath = join(localDirectory, entry.name);

    if (entry.isDirectory()) {
      await uploadDirectory(
        localPath,
        `${storagePrefix}/${entry.name}`
      );
      continue;
    }

    const objectPath = `${storagePrefix}/${entry.name}`;
    const fileBuffer = await readFile(localPath);

    const contentType = entry.name.endsWith(".m3u8")
      ? "application/vnd.apple.mpegurl"
      : entry.name.endsWith(".ts")
        ? "video/mp2t"
        : "application/octet-stream";

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(objectPath, fileBuffer, {
        contentType,
        upsert: true,
      });

    if (error) {
      throw new Error(
        `Upload failed for ${objectPath}: ${error.message}`
      );
    }
  }
}

async function directorySize(
  directory: string
): Promise<number> {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  let total = 0;

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      total += await directorySize(path);
    } else {
      total += (await stat(path)).size;
    }
  }

  return total;
}

async function processProfile(
  inputFile: string,
  profile: ProcessingProfile,
  media: MediaAsset,
  workDirectory: string
) {
  const profileDirectory = join(
    workDirectory,
    profile.profile_name
  );

  await mkdir(profileDirectory, { recursive: true });

  const playlistPath = join(
    profileDirectory,
    "index.m3u8"
  );

  const segmentPattern = join(
    profileDirectory,
    "segment_%05d.ts"
  );

  await runFFmpeg([
    "-y",
    "-i", inputFile,
    "-map", "0:v:0",
    "-map", "0:a:0?",
    "-vf",
    `scale=-2:${profile.height}:force_original_aspect_ratio=decrease`,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-b:v", `${profile.video_bitrate_kbps}k`,
    "-maxrate", `${Math.round(profile.video_bitrate_kbps * 1.2)}k`,
    "-bufsize", `${profile.video_bitrate_kbps * 2}k`,
    "-c:a", "aac",
    "-b:a", `${profile.audio_bitrate_kbps}k`,
    "-ac", "2",
    "-f", "hls",
    "-hls_time", "6",
    "-hls_playlist_type", "vod",
    "-hls_segment_filename", segmentPattern,
    playlistPath,
  ]);

  const storagePrefix =
    `processed/${media.id}/${profile.profile_name}`;

  await uploadDirectory(profileDirectory, storagePrefix);

  const fileSize = await directorySize(profileDirectory);

  const { error } = await supabase.rpc(
    "register_itia_processing_output",
    {
      p_media_asset_id: media.id,
      p_profile_name: profile.profile_name,
      p_output_storage_path: storagePrefix,
      p_manifest_path: `${storagePrefix}/index.m3u8`,
      p_width: profile.width,
      p_height: profile.height,
      p_bitrate_kbps: profile.video_bitrate_kbps,
      p_duration_seconds: media.duration_seconds,
      p_file_size_bytes: fileSize,
      p_output_metadata: {
        format: "HLS",
        video_codec: "h264",
        audio_codec: "aac",
        playlist: "index.m3u8",
        segment_duration_seconds: 6,
      },
    }
  );

  if (error) {
    throw new Error(
      `Output registration failed: ${error.message}`
    );
  }

  console.log(
    `Processed ${media.title}: ${profile.profile_name}`
  );
}

async function processJob(job: ProcessingJob) {
  const workDirectory = await mkdtemp(
    join(tmpdir(), "itia-processing-")
  );

  try {
    console.log(`Claimed job: ${job.id}`);

    const { data: media, error: mediaError } = await supabase
      .from("media_assets")
      .select(
        "id, storage_path, duration_seconds, title, rights_status, verified_at"
      )
      .eq("id", job.media_asset_id)
      .single();

    if (mediaError || !media) {
      throw new Error(
        mediaError?.message || "Media asset not found"
      );
    }

    if (
      media.rights_status !== "approved" ||
      !media.verified_at
    ) {
      throw new Error(
        "Media has not been approved and verified for processing"
      );
    }

    const inputPath =
      job.input_storage_path || media.storage_path;

    const { data: inputFile, error: downloadError } =
      await supabase.storage
        .from(BUCKET)
        .download(inputPath);

    if (downloadError || !inputFile) {
      throw new Error(
        downloadError?.message ||
          "Could not download source video"
      );
    }

    const localInput = join(
      workDirectory,
      basename(inputPath) || "source-video.mp4"
    );

    const inputBuffer = Buffer.from(
      await inputFile.arrayBuffer()
    );

    await writeFile(localInput, inputBuffer);

    const { data: profiles, error: profileError } =
      await supabase
        .from("media_processing_profiles")
        .select(
          "profile_name, width, height, video_bitrate_kbps, audio_bitrate_kbps"
        )
        .eq("is_active", true)
        .order("height", { ascending: true });

    if (
      profileError ||
      !profiles ||
      profiles.length === 0
    ) {
      throw new Error(
        profileError?.message ||
          "No active processing profiles found"
      );
    }

    for (const profile of profiles as ProcessingProfile[]) {
      await processProfile(
        localInput,
        profile,
        media as MediaAsset,
        workDirectory
      );
    }

    const completedPath = `processed/${media.id}`;

    const { data: completed, error: completeError } =
      await supabase.rpc(
        "complete_itia_media_processing_job",
        {
          p_job_id: job.id,
          p_output_storage_path: completedPath,
          p_processing_metadata: {
            format: "HLS",
            profiles_processed: profiles.map(
              (profile) => profile.profile_name
            ),
            completed_at: new Date().toISOString(),
          },
        }
      );

    if (completeError || completed !== true) {
      throw new Error(
        completeError?.message ||
          "Database did not confirm job completion"
      );
    }

    console.log(`Job completed: ${job.id}`);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : String(error);

    console.error(`Job failed: ${job.id}`, message);

    const { error: failError } = await supabase.rpc(
      "fail_itia_media_processing_job",
      {
        p_job_id: job.id,
        p_error_message: message.slice(0, 2000),
      }
    );

    if (failError) {
      console.error(
        "Could not record job failure:",
        failError.message
      );
    }
  } finally {
    await rm(workDirectory, {
      recursive: true,
      force: true,
    });
  }
}

async function claimNextJob(): Promise<ProcessingJob | null> {
  const { data, error } = await supabase.rpc(
    "claim_itia_media_processing_job",
    {
      p_worker_id: WORKER_ID,
    }
  );

  if (error) {
    throw new Error(
      `Job claim failed: ${error.message}`
    );
  }

  if (!data || data.length === 0) {
    return null;
  }

  return data[0] as ProcessingJob;
}

async function startWorker() {
  console.log("==================================");
  console.log("ITIA MEDIA PROCESSING WORKER");
  console.log("==================================");
  console.log("Waiting for video-processing jobs...");

  while (true) {
    try {
      const job = await claimNextJob();

      if (job) {
        await processJob(job);
      } else {
        await new Promise((resolve) =>
          setTimeout(resolve, POLL_INTERVAL)
        );
      }
    } catch (error) {
      console.error("Worker error:", error);

      await new Promise((resolve) =>
        setTimeout(resolve, POLL_INTERVAL)
      );
    }
  }
}

startWorker().catch((error) => {
  console.error("Worker stopped:", error);
  process.exitCode = 1;
});
