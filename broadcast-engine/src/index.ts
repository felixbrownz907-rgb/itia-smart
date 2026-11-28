
import "dotenv/config";
import { supabase } from "./supabase.js";

async function startEngine() {
  console.log("================================");
  console.log("ITIA ONE BROADCAST ENGINE");
  console.log("================================");
  console.log("Connecting to Supabase...");

  const { data, error } = await supabase.rpc(
    "get_itia_one_playout_snapshot"
  );

  if (error) {
    console.error("Connection failed:", error.message);
    process.exitCode = 1;
    return;
  }

  console.log("Connection successful.");
  console.log("Broadcast snapshot:");
  console.log(JSON.stringify(data, null, 2));

  console.log("================================");
  console.log("ITIA ONE ENGINE INITIALISED");
  console.log("================================");
}

startEngine().catch((error) => {
  console.error("Engine error:", error);
  process.exitCode = 1;
});
