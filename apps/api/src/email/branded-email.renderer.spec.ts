import { BrandedEmailRenderer } from './branded-email.renderer';

function makeRenderer(
  logo = 'https://logo.test/gogocash-logo.png',
): BrandedEmailRenderer {
  return new BrandedEmailRenderer({ get: () => logo } as never);
}

describe('BrandedEmailRenderer', () => {
  describe('renderPdpaExport', () => {
    it('renders the signed download URL and CTA for the link variant (en)', async () => {
      const html = await makeRenderer().renderPdpaExport({
        locale: 'en',
        variant: 'link',
        url: 'https://signed.example/export.zip?sig=1',
      });
      expect(html).toContain('https://signed.example/export.zip');
      expect(html).toContain('Download your data');
      expect(html).toContain('<!DOCTYPE');
      expect(html).toContain('https://logo.test/gogocash-logo.png');
    });

    it('renders the attachment variant without a download link (en)', async () => {
      const html = await makeRenderer().renderPdpaExport({
        locale: 'en',
        variant: 'attachment',
      });
      expect(html).toContain('attached to this email');
      expect(html).not.toContain('Download your data');
    });

    it('renders Thai copy for the th locale', async () => {
      const html = await makeRenderer().renderPdpaExport({
        locale: 'th',
        variant: 'attachment',
      });
      expect(html).toContain('ไฟล์ ZIP การส่งออกข้อมูล');
    });
  });

  describe('renderAdminInvite', () => {
    it('renders the invite link, role, and graphite admin identity', async () => {
      const html = await makeRenderer().renderAdminInvite(
        'editor',
        'https://admin.test/accept-invite?token=abc&email=a%40b.co',
      );
      expect(html).toContain('https://admin.test/accept-invite');
      expect(html).toContain('editor');
      expect(html).toContain('Accept invitation');
      expect(html).toContain('#33474F'); // graphite admin masthead
      expect(html).toContain('ADMIN');
    });
  });

  describe('renderAdminReset', () => {
    it('renders the reset link and graphite admin identity', async () => {
      const html = await makeRenderer().renderAdminReset(
        'https://admin.test/reset-password?token=xyz',
      );
      expect(html).toContain('https://admin.test/reset-password');
      expect(html).toContain('Reset password');
      expect(html).toContain('#33474F');
    });
  });

  describe('renderNotification', () => {
    it('renders subject, body lines, and the opt-out notice (member identity)', async () => {
      const html = await makeRenderer().renderNotification({
        subject: 'You were paid 25.00 USDT',
        lines: ['We sent 25.00 USDT to your account.', 'Reference: abc123'],
        category: 'money',
      });
      expect(html).toContain('25.00 USDT');
      expect(html).toContain('Reference: abc123');
      expect(html).toContain('Account settings'); // opt-out notice
      expect(html).toContain('#00B14F'); // member identity green
    });

    it('escapes HTML in body lines (the injection guard moved from the catalog)', async () => {
      const html = await makeRenderer().renderNotification({
        subject: 'Cashback tracked',
        lines: ['<script>alert(1)</script>'],
        category: 'rewards',
      });
      expect(html).not.toContain('<script>');
      expect(html).toContain('&lt;script&gt;');
    });
  });

  describe('renderOtp / renderLoginOtp', () => {
    it('renders the OTP code intact in the English verification email', async () => {
      const html = await makeRenderer().renderOtp('824159');
      expect(html).toContain('824159');
      expect(html).toContain('verification code');
      expect(html).toContain('<!DOCTYPE');
    });

    it('renders the OTP code intact in the Thai login email', async () => {
      const html = await makeRenderer().renderLoginOtp('508213');
      expect(html).toContain('508213');
      expect(html).toContain('รหัสเข้าสู่ระบบ');
    });
  });
});
