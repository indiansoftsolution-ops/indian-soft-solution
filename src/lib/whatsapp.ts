
const WHATSAPP_NUMBER = '917007283040';

export function openWhatsAppInquiry(
  subject: string = 'General Inquiry',
  customerType: string = 'Website Customer'
) {
  const message = `Hello Indian Soft Solution!

Inquiry: ${subject}
Customer Type: ${customerType}

I would like to know more about your services.`;

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

  window.open(url, '_blank', 'noopener,noreferrer');
}
