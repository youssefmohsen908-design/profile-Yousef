import {handle} from "@/backend/api";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const route=async(r:Request,ctx:{params:Promise<{path:string[]}>})=>handle(r,(await ctx.params).path);
export {route as GET,route as POST,route as PUT,route as DELETE};
