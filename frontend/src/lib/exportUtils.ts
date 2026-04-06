import api from '../services/api';

/**
 * Trigger browser print dialog
 * Users can save as PDF from the print dialog (Ctrl+P or Cmd+P)
 */
export const triggerPrint = (): void => {
  window.print();
};

/**
 * Extract a filename from Content-Disposition if provided by the backend.
 */
const getFilenameFromDisposition = (contentDisposition?: string): string | null => {
  if (!contentDisposition) return null;

  const encodedMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (encodedMatch && encodedMatch[1]) {
    return decodeURIComponent(encodedMatch[1]);
  }

  const basicMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  if (basicMatch && basicMatch[1]) {
    return basicMatch[1];
  }

  return null;
};

/**
 * Download a server-generated Purchase Order PDF.
 */
export const downloadPurchaseOrderPDF = async (purchaseOrderId: string): Promise<void> => {
  const res = await api.get(`/export/purchase-orders/${purchaseOrderId}/pdf`, {
    responseType: 'blob',
  });

  const contentDisposition = (res.headers['content-disposition'] as string | undefined) || '';
  const filename =
    getFilenameFromDisposition(contentDisposition) || `purchase-order-${purchaseOrderId}.pdf`;

  const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.URL.revokeObjectURL(url);
};
