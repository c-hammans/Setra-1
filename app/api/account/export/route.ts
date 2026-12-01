import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {streamAccountExport} from "@/lib/data/account-export-stream";

const tables=[
  {key:"profile",table:"profiles",owner:"id"},{key:"custom_exercises",table:"exercises",owner:"owner_id"},
  {key:"strength_templates",table:"workout_templates",owner:"user_id"},{key:"strength_template_exercises",table:"template_exercises",owner:"user_id"},{key:"strength_template_supersets",table:"template_supersets",owner:"user_id"},{key:"strength_template_warmups",table:"template_warmup_items",owner:"user_id"},
  {key:"strength_schedule",table:"scheduled_workouts",owner:"user_id"},{key:"strength_workouts",table:"workouts",owner:"user_id"},{key:"strength_workout_exercises",table:"workout_exercises",owner:"user_id"},{key:"strength_workout_sets",table:"workout_sets",owner:"user_id"},{key:"strength_workout_warmups",table:"workout_warmup_items",owner:"user_id"},
  {key:"training_sessions",table:"training_sessions",owner:"user_id"},{key:"training_session_blocks",table:"training_session_blocks",owner:"user_id"},{key:"activity_file_imports",table:"activity_import_receipts",owner:"user_id"},{key:"endurance_templates",table:"endurance_templates",owner:"user_id"},{key:"endurance_template_blocks",table:"endurance_template_blocks",owner:"user_id"},
  {key:"awards",table:"user_achievements",owner:"user_id"},{key:"usage_days",table:"user_usage_days",owner:"user_id",cursor:"local_date"},{key:"training_plan_occurrences",table:"training_plan_occurrences",owner:"user_id"},{key:"analytics_events",table:"product_analytics_events",owner:"user_id"},{key:"feedback",table:"beta_feedback",owner:"user_id"},{key:"premium_waitlist",table:"premium_waitlist",owner:"user_id"},{key:"account_deletion_requests",table:"account_deletion_requests",owner:"user_id",cursor:"user_id"},
] as const;

export async function GET(){
  const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)return NextResponse.json({error:"Please sign in again."},{status:401});
  const startedAt=new Date().toISOString();
  const stream=streamAccountExport(user.id,startedAt,tables.map(item=>{
    const cursor="cursor" in item?item.cursor:"id";
    return {
      key:item.key,
      cursor,
      async fetchPage(after,limit,signal){
        let query=supabase.from(item.table).select("*").eq(item.owner,user.id).order(cursor,{ascending:true}).limit(limit);
        if(after!==undefined)query=query.gt(cursor,after);
        const {data,error}=await query.abortSignal(signal);
        if(error)throw error;
        return data??[];
      },
    };
  }));
  return new NextResponse(stream,{headers:{"content-type":"application/json; charset=utf-8","content-disposition":`attachment; filename="setra-data-${startedAt.slice(0,10)}.json"`,"cache-control":"no-store","x-setra-export-scope":"cloud-only"}});
}
