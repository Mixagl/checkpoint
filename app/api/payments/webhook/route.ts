import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const event = body.event;
    const payment = body.object;

    if (event !== "payment.succeeded") {
      // Другие события (payment.canceled и т.д.) можно обработать позже
      return NextResponse.json({ ok: true });
    }

    // 1. Проверяем статус через API ЮKassa (не доверяем телу вебхука)
    const shopId = process.env.YOOKASSA_SHOP_ID!;
    const secretKey = process.env.YOOKASSA_SECRET_KEY!;
    const auth = Buffer.from(`${shopId}:${secretKey}`).toString("base64");

    const verifyResponse = await fetch(
      `https://api.yookassa.ru/v3/payments/${payment.id}`,
      {
        headers: { Authorization: `Basic ${auth}` },
      },
    );

    if (!verifyResponse.ok) {
      console.error("Webhook verify failed");
      return NextResponse.json({ ok: false }, { status: 502 });
    }

    const verified = await verifyResponse.json();
    if (verified.status !== "succeeded") {
      return NextResponse.json({ ok: true });
    }

    // 2. Обновляем запись в базе
    await prisma.payment.update({
      where: { yookassaId: payment.id },
      data: { status: "succeeded" },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
