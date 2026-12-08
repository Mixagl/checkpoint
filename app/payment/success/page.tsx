"use client";

import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";

export default function PaymentSuccessPage() {
  const searchParams = useSearchParams();
  const qrCode = searchParams.get("qr");

  if (!qrCode) {
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="text-2xl font-bold">Код не найден</h1>
        <p className="mt-4 text-muted">
          Проверьте ссылку или обратитесь на ресепшен.
        </p>
        <Link href="/" className="mt-6 inline-block text-accent">
          На главную
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-24 text-center">
      <p className="text-xs uppercase tracking-wider text-accent">
        Оплата прошла
      </p>
      <h1 className="mt-3 text-3xl font-bold">Ваш абонемент готов.</h1>
      <p className="mt-3 text-muted">
        Покажите этот QR-код на ресепшене клуба.
      </p>

      <div className="mt-10 inline-block rounded-2xl border border-border bg-surface p-8">
        <QRCodeSVG
          value={qrCode}
          size={200}
          bgColor="#F5F6F8"
          fgColor="#0F1115"
        />
        <p className="mt-4 font-mono text-sm text-muted">{qrCode}</p>
      </div>

      <p className="mt-8 text-sm text-muted">
        Администратор отсканирует код и посадит вас на свободное место в
        выбранной зоне.
      </p>
    </div>
  );
}
