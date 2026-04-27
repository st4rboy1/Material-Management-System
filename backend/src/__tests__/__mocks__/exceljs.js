// Mock exceljs to avoid uuid ESM module loading issues in Jest
class Workbook {
  constructor() {
    this.worksheets = [];
  }
  addWorksheet() {
    const sheet = { columns: [], addRow: jest.fn(), getRow: jest.fn() };
    this.worksheets.push(sheet);
    return sheet;
  }
  async xlsx() {
    return { writeBuffer: jest.fn().mockResolvedValue(Buffer.from('mock')) };
  }
}

module.exports = { Workbook };
