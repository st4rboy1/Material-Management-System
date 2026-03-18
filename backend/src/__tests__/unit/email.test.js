jest.mock('nodemailer');

const nodemailer = require('nodemailer');

const mockSendMail = jest.fn();
nodemailer.createTransport.mockReturnValue({ sendMail: mockSendMail });

const { sendLowStockAlert } = require('../../utils/email');

const sampleMaterials = [
  { name: 'Steel Rod', sku: 'MAT-001', quantity: 5, unit: 'pcs', minimum_stock: 10 },
  { name: 'Copper Wire', sku: 'MAT-002', quantity: 2, unit: 'meters', minimumStock: 20 },
];

describe('sendLowStockAlert', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    mockSendMail.mockReset();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('skips sending when SMTP_USER is not configured', async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    await sendLowStockAlert(sampleMaterials);

    expect(mockSendMail).not.toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Email not configured'));
    consoleSpy.mockRestore();
  });

  it('skips sending when SMTP_PASS is not configured', async () => {
    process.env.SMTP_USER = 'user@test.com';
    delete process.env.SMTP_PASS;

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    await sendLowStockAlert(sampleMaterials);

    expect(mockSendMail).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('sends email when SMTP credentials are configured', async () => {
    process.env.SMTP_USER = 'sender@test.com';
    process.env.SMTP_PASS = 'secret';
    process.env.NOTIFICATION_EMAIL = 'admin@test.com';
    mockSendMail.mockResolvedValue({ messageId: '123' });

    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    await sendLowStockAlert(sampleMaterials);

    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const callArgs = mockSendMail.mock.calls[0][0];
    expect(callArgs.from).toBe('sender@test.com');
    expect(callArgs.to).toBe('admin@test.com');
    expect(callArgs.subject).toContain('Low Stock Alert');
    expect(callArgs.subject).toContain('2 material(s)');
    expect(callArgs.text).toContain('Steel Rod');
    expect(callArgs.text).toContain('Copper Wire');
    expect(callArgs.html).toContain('MAT-001');
    expect(callArgs.html).toContain('MAT-002');
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('sent successfully'));
    consoleSpy.mockRestore();
  });

  it('handles sendMail failure gracefully without throwing', async () => {
    process.env.SMTP_USER = 'sender@test.com';
    process.env.SMTP_PASS = 'secret';
    mockSendMail.mockRejectedValue(new Error('SMTP connection refused'));

    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
    await expect(sendLowStockAlert(sampleMaterials)).resolves.toBeUndefined();

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Failed to send email'),
      'SMTP connection refused',
    );
    consoleErrorSpy.mockRestore();
  });

  it('formats material list with minimum_stock fallback to minimumStock', async () => {
    process.env.SMTP_USER = 'sender@test.com';
    process.env.SMTP_PASS = 'secret';
    mockSendMail.mockResolvedValue({});

    jest.spyOn(console, 'log').mockImplementation();
    await sendLowStockAlert(sampleMaterials);

    const callArgs = mockSendMail.mock.calls[0][0];
    // First material uses minimum_stock
    expect(callArgs.text).toContain('Minimum: 10');
    // Second material uses minimumStock
    expect(callArgs.text).toContain('Minimum: 20');
    console.log.mockRestore();
  });
});
