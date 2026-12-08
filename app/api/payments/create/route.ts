import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

// Тарифы: цена в рублях и количество часов
const TARIFFS: Record<
  string,
  { amount: number; hours: number; label: string }
> = {
  night: { amount: 700, hours: 9, label: "Ночной пакет" },
  day: { amount: 900, hours: 24, label: "Дневной безлимит" },
  "10h": { amount: 1200, hours: 10, label: "Абонемент 10 часов" },
  "30h": { amount: 3200, hours: 30, label: "Абонемент 30 часов" },
  "100h": { amount: 9500, hours: 100, label: "Абонемент 100 часов" },
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { phone, tariff } = body;

    // 1. Валидация
    if (!phone || typeof phone !== "string" || phone.length < 10) {
      return NextResponse.json(
        { error: "Укажите корректный номер телефона" },
        { status: 400 },
      );
    }

    const tariffInfo = TARIFFS[tariff];
    if (!tariffInfo) {
      return NextResponse.json({ error: "Неизвестный тариф" }, { status: 400 });
    }

    // 2. Генерируем уникальный QR-код (ваучер)
    const qrCode = `CP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    // 3. Создаём платёж в ЮKassa
    const shopId = process.env.YOOKASSA_SHOP_ID!;
    const secretKey = process.env.YOOKASSA_SECRET_KEY!;
    const auth = Buffer.from(`${shopId}:${secretKey}`).toString("base64");

    const idempotenceKey = crypto.randomUUID();

    const yookassaResponse = await fetch(
      "https://api.yookassa.ru/v3/payments",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotence-Key": idempotenceKey,
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          amount: {
            value: tariffInfo.amount.toFixed(2),
            currency: "RUB",
          },
          capture: true, // автоматически подтверждаем после оплаты
          confirmation: {
            type: "redirect",
            return_url: `${process.env.NEXT_PUBLIC_APP_URL}/payment/success?qr=${qrCode}`,
          },
          description: `Checkpoint: ${tariffInfo.label}`,
          metadata: {
            phone,
            tariff,
            qrCode,
          },
        }),
      },
    );

    if (!yookassaResponse.ok) {
      const errorText = await yookassaResponse.text();
      console.error("YooKassa error:", errorText);
      return NextResponse.json(
        { error: "Не удалось создать платёж" },
        { status: 502 },
      );
    }

    const payment = await yookassaResponse.json();

    // 4. Сохраняем в базу со статусом pending
    await prisma.payment.create({
      data: {
        phone,
        tariff,
        amount: tariffInfo.amount,
        status: "pending",
        qrCode,
        yookassaId: payment.id,
      },
    });

    // 5. Возвращаем ссылку на оплату
    return NextResponse.json({
      confirmationUrl: payment.confirmation.confirmation_url,
      qrCode,
    });
  } catch (error) {
    console.error("Payment creation error:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}
