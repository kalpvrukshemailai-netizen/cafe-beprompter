import { NextRequest, NextResponse } from "next/server";
import {
  flushStoreToSupabase,
  getCampaigns,
  logActivity,
  sendPromoCampaign,
} from "@/lib/db";
import { withTenantContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    return NextResponse.json({ campaigns: getCampaigns() });
  });
}

export async function POST(req: NextRequest) {
  return withTenantContext(req, async ({ session }) => {
    if (!session) {
      return NextResponse.json(
        { error: "Staff login required" },
        { status: 401 }
      );
    }
    const body = (await req.json()) as {
      title: string;
      message: string;
      channel?: "whatsapp" | "sms";
    };
    if (!body.title || !body.message) {
      return NextResponse.json(
        { error: "title and message are required" },
        { status: 400 }
      );
    }
    const campaign = sendPromoCampaign({
      title: body.title,
      message: body.message,
      channel: body.channel || "whatsapp",
    });
    logActivity({
      outletId: session.outletId,
      actorName: session.name,
      actorRole: session.role,
      action: "PROMO_CAMPAIGN_SENT",
      details: `${campaign.title} via ${campaign.channel.toUpperCase()} to ${campaign.recipientCount} opted-in guests`,
    });
    await flushStoreToSupabase();
    return NextResponse.json({ campaign }, { status: 201 });
  });
}
