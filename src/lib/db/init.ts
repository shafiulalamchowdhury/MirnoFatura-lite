import { getDatabaseHealth } from "./index";

const health = getDatabaseHealth();
console.log("Local SQLite database initialized successfully:");
console.log(JSON.stringify(health, null, 2));
