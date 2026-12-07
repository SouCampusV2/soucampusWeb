// Удаление аккаунта самим человеком (07.12, GDPR — право на удаление).
// Чистые правила без базы — их закрывает тест; работа — /api/account/delete.

/** Слово, которое человек печатает в окне подтверждения. */
export const DELETE_WORD = "DELETE";

/**
 * Насколько свежим должен быть вход. Удаление необратимо, а открытая
 * вкладка на чужом или оставленном без присмотра компьютере — обычная
 * история: сессия живёт неделями. Свежий вход доказывает, что за
 * клавиатурой хозяин, а не тот, кто сел за его ноутбук.
 */
export const FRESH_SIGN_IN_MS = 10 * 60 * 1000;

/** Совпадает ли введённое слово. Пробелы по краям прощаем, регистр — нет:
 *  «delete» мог напечатать и тот, кто окно не прочёл. */
export function isDeleteWord(input: unknown): boolean {
  return typeof input === "string" && input.trim() === DELETE_WORD;
}

/**
 * Вошёл ли человек недавно. lastSignInAt — из Supabase Auth
 * (`user.last_sign_in_at`): меняется при входе паролем, через Discord или
 * по ссылке из письма, но НЕ при тихом продлении сессии — поэтому и годится.
 * Нет даты или дата из будущего (часы сломаны) — не свежий.
 */
export function isFreshSignIn(lastSignInAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastSignInAt) return false;
  const at = Date.parse(lastSignInAt);
  if (Number.isNaN(at)) return false;
  const age = now - at;
  return age >= -60_000 && age <= FRESH_SIGN_IN_MS;
}
