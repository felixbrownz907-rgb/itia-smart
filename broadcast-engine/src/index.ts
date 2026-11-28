
import "dotenv/config";
import { supabase } from "./supabase.js";

const CHANNEL_ID =
  process.env.ITIA_CHANNEL_ID ||
  "6ff16682-d2b8-477d-a2f0-4fa6e90c3657";

const ENGINE_ID =
  process.env.ENGINE_ID || "itia-one-engine-01";

const CHECK_INTERVAL = 15000;

async function monitorBroadcast() {
  const { data, error } = await supabase.rpc(
    "get_itia_one_playout_snapshot"
  );

  if (error) {
    console.error("Broadcast snapshot error:", error.message);

    await supabase.rpc("record_itia_engine_heartbeat", {
      p_channel_id: CHANNEL_ID,
      p_engine_id: ENGINE_ID,
      p_engine_status: "degraded",
      p_current_schedule_id: null,
      p_metadata: {
        error: error.message,
        checked_at: new Date().toISOString(),
      },
    });

    return;
  }

  const snapshot = data as Record<string, any>;

  const current = snapshot?.current_programme;

  const scheduleId =
    current?.schedule_id ??
    current?.id ??
    null;

  const { error: heartbeatError } = await supabase.rpc(
    "record_itia_engine_heartbeat",
    {
      p_channel_id: CHANNEL_ID,
      p_engine_id: ENGINE_ID,
      p_engine_status: "running",
      p_current_schedule_id: scheduleId,
      p_metadata: {
        channel_mode: snapshot?.channel_mode,
        current_programme: current,
        next_programme: snapshot?.next_programme,
        server_time: snapshot?.server_time,
        checked_at: new Date().toISOString(),
      },
    }
  );

  if (heartbeatError) {
    console.error("Heartbeat error:", heartbeatError.message);
    return;
  }

  console.log(
    `[ITIA ONE] Engine running | Mode: ${snapshot?.channel_mode} | Server time: ${snapshot?.server_time}`
  );
}

async function startEngine() {
  console.log("================================");
  console.log("ITIA ONE BROADCAST ENGINE");
  console.log("================================");

  await monitorBroadcast();

  setInterval(() => {
    void monitorBroadcast().catch((error) => {
      console.error("Monitoring failure:", error);
    });
  }, CHECK_INTERVAL);
}

startEngine().catch((error) => {
  console.error("Engine startup failed:", error);
  process.exitCode = 1;
});
