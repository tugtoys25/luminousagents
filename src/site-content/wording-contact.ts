import type { Wording } from './wording';

export const CONTACT_WORDING = [
  ['metaTitle', 'Browser title', 'Contact Our Team'],
  ['metaDescription', 'Search engine description', 'Contact the Luminous Agents team about casino and hospitality investment opportunities.', 'textarea'],
  ['schemaName', 'Name given to search engines', 'Contact Luminous Agents'],
  ['heroEyebrow', 'Top banner: small label', 'LUMINOUS AGENTS'],
  ['heroHeading', 'Top banner: heading', 'Start a conversation'],
  ['heroIntro', 'Top banner: paragraph', 'Call, email or message us directly, or send an enquiry below. Please do not include passwords, identity documents or confidential deal materials.', 'textarea'],
  ['successNotice', 'Message after sending', 'Thank you. Your enquiry has been received for review. Please do not send confidential documents through this form.', 'textarea'],
  ['errorNotice', 'Message when sending failed', 'Some required fields were missing or the security check failed. Please review the form and try again.', 'textarea'],
  ['labelName', 'Label: full name', 'Full name *'],
  ['labelEmail', 'Label: email', 'Business email *'],
  ['labelCompany', 'Label: company', 'Company'],
  ['labelMessage', 'Label: message', 'How can we help? *'],
  ['labelConsent', 'Consent checkbox text', 'I agree that Luminous Agents may use these details to respond to my enquiry. *', 'textarea'],
  ['privacyBefore', 'Privacy sentence: text before the link', 'Please read our'],
  ['privacyLink', 'Privacy sentence: link text', 'privacy notice'],
  ['privacyAfter', 'Privacy sentence: text after the link', '. This form is for initial contact only and is not a secure document-transfer channel.', 'textarea'],
  ['sendButton', 'Send button', 'Send enquiry'],
  ['asideEyebrow', 'Side box: small label', 'DIRECT CONTACT'],
  ['asideHeading', 'Side box: heading', 'Speak with the Chairman'],
  ['asideIntro', 'Side box: paragraph', 'For any casino for sale, casino hotel, management or consulting requirement. Enquiries are treated in strict confidence.', 'textarea'],
  ['whatsappButton', 'WhatsApp button', 'Chat on WhatsApp'],
  ['officesLabel', 'Offices: label', 'Offices'],
  ['asideNote', 'Side box: note', 'Please do not send passwords, identity documents or confidential deal materials through the form or by email.', 'textarea'],
] as const satisfies readonly Wording[];

export type ContactKey = (typeof CONTACT_WORDING)[number][0];
