import { IsIn, IsString, Matches } from 'class-validator';

/**
 * #2069 — body for the local-only mock `POST /telegram-auth/complete`.
 * The route is fail-closed unless TELEGRAM_MOCK_AUTH_ENABLED is exact `true`.
 */
export class TelegramCompleteLoginDto {
  @IsString()
  @Matches(/^[a-f0-9-]{8,128}$/i)
  sessionId: string;

  @IsString()
  @IsIn(['email', 'mobile', 'password'])
  type: 'email' | 'mobile' | 'password';
}
