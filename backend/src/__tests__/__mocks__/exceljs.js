// Mock exceljs to avoid uuid ESM module loading issues in Jest
const Workbook = jest.fn().mockImplementation(function () {
  this.worksheets = [];
  this.addWorksheet = jest.fn().mockReturnValue({
    columns: [],
    addRow: jest.fn(),
    getRow: jest.fn(),
  });
  this.xlsx = {
    writeBuffer: jest.fn().mockResolvedValue(Buffer.from('mock')),
  };
});

module.exports = { Workbook };
