import { NextResponse } from "next/server"; import { clearSession, originAllowed } from "@/lib/auth";
export async function POST(){if(!(await originAllowed()))return NextResponse.json({error:"Invalid request origin."},{status:403});await clearSession();return NextResponse.json({ok:true})}
