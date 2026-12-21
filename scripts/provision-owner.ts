import "dotenv/config";
import bcrypt from "bcryptjs";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { count, eq } from "drizzle-orm";
import { users } from "../src/db/schema";

async function main(){const url=process.env.DATABASE_URL,email=process.env.OWNER_EMAIL?.trim().toLowerCase(),password=process.env.OWNER_PASSWORD,name=process.env.OWNER_NAME?.trim();if(!url||!email||!password||!name){console.error("Set DATABASE_URL, OWNER_EMAIL, OWNER_PASSWORD (12+ characters), and OWNER_NAME in your private environment before provisioning.");process.exit(1)}if(password.length<12){console.error("OWNER_PASSWORD must be at least 12 characters.");process.exit(1)}const client=postgres(url,{max:1,prepare:false});try{const db=drizzle(client);const [{value:owners}]=await db.select({value:count()}).from(users).where(eq(users.role,"owner"));if(Number(owners)>0){console.error("An owner is already provisioned. This one-time script will not create or promote another account.");process.exitCode=1;return}const hash=await bcrypt.hash(password,12);await db.insert(users).values({email,name,passwordHash:hash,role:"owner",active:true});console.log(`Owner account provisioned for ${email}. Keep credentials in your password manager and remove them from the shell environment.`)}finally{await client.end()}}
main().catch(e=>{console.error("Owner provisioning failed:",e instanceof Error?e.message:"unknown error");process.exitCode=1});
