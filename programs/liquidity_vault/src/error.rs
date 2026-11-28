use anchor_lang::prelude::*;

#[error_code]
pub enum VaultError {
    #[msg("Сумма должна быть больше нуля")]
    ZeroAmount,
    #[msg("Депозит слишком мал: share-токенов вышло бы 0")]
    SharesTooSmall,
    #[msg("В vault нет shares")]
    VaultEmpty,
    #[msg("Вывод слишком мал: токенов вышло бы 0")]
    WithdrawTooSmall,
    #[msg("Переполнение при расчёте")]
    MathOverflow,
}
