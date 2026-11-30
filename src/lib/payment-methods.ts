// Какими способами можно платить на странице оплаты Stripe (30.11).
//
// Один выключатель на код и на тексты: /api/checkout передаёт этот список
// Stripe, а FAQ, /privacy и /terms по нему пишут «картой» или «картой или
// PayPal». Так текст не обещает PayPal, которого нет, и наоборот.
//
// Зачем выключатель, а не просто "paypal" в списке: если PayPal не включён
// в Stripe Dashboard (отдельно в тестовом и в живом режиме), Stripe
// отказывает в создании сессии — и оплата перестаёт работать целиком, даже
// картой. С выключателем мёрж в master безопасен: на проде PayPal появится,
// только когда STRIPE_PAYPAL=on поставлен в Vercel (Production), а это
// делается после включения PayPal в живом Stripe.
//
// PayPal подтверждает оплату сразу (не «деньги через три дня»), поэтому
// вебхук checkout.session.completed его покрывает — см. комментарий у
// payment_method_types в /api/checkout.
//
// Файл без импортов: его читают и страницы, и обработчик оплаты.
// Значение берётся при сборке страниц, поэтому после смены переменной в
// Vercel нужен редеплой (Vercel и так просит его при смене env).

export function paypalEnabled(): boolean {
  return process.env.STRIPE_PAYPAL === "on";
}

export function checkoutPaymentMethods(): ("card" | "paypal")[] {
  return paypalEnabled() ? ["card", "paypal"] : ["card"];
}
