import { NextResponse } from "next/server"; import { getAdmin } from "@/lib/auth";
export async function GET(){const user=await getAdmin();return user?NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}}):NextResponse.json({user:null},{status:401})}
