/**
 * Trigger browser print dialog
 * Users can save as PDF from the print dialog (Ctrl+P or Cmd+P)
 */
export const triggerPrint = (): void => {
  window.print();
};

/**
 * Export to PDF using browser's native print dialog
 * Users select "Save as PDF" as the printer when the dialog opens
 */
export const exportToPDF = (): void => {
  // Add a brief delay to allow the print dialog to recognize this is a PDF export action
  window.print();
};
