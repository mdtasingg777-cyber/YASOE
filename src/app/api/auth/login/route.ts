import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, adminActivityLogs } from "@/db/schema";
import { createSession, originAllowed } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
const attempts = new Map<string,{count:number;start:number}>();
export async function POST(req:NextRequest){
 if(!(await originAllowed())) return NextResponse.json({error:"Request origin could not be verified."},{status:403});
 if(!db) return NextResponse.json({error:"Admin sign-in requires the database to be configured."},{status:503});
 const ip=req.headers.get("x-forwarded-for")?.split(",")[0]||"unknown"; const now=Date.now(); const a=attempts.get(ip); if(a&&now-a.start<600000&&a.count>=8)return NextResponse.json({error:"Too many sign-in attempts. Try again later."},{status:429});
 let body:unknown;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const parsed=loginSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Enter a valid email and password."},{status:400});
 const email=parsed.data.email.toLowerCase(); const [user]=await db.select().from(users).where(eq(users.email,email)).limit(1);
 if(!user||!user.active||!(await bcrypt.compare(parsed.data.password,user.passwordHash))){ attempts.set(ip,{count:(a?.count||0)+1,start:a?.start||now}); return NextResponse.json({error:"Email or password is incorrect."},{status:401}); }
 attempts.delete(ip);await createSession(user.id,user.role);await db.update(users).set({lastLoginAt:new Date()}).where(eq(users.id,user.id));await db.insert(adminActivityLogs).values({actorId:user.id,action:"admin.login",recordType:"user",recordId:user.id,ip});
 return NextResponse.json({user:{name:user.name,role:user.role}});
}
