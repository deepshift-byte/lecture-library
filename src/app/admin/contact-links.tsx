import { Mail, MessageCircle, Phone } from "lucide-react";

export function ContactLinks({ phone, email }: { phone?: string | null; email?: string | null }) {
  const digits = (phone ?? "").replace(/[^\d+]/g, "");
  const wa = digits.replace(/^\+/, "").replace(/^0/, "256");
  return (
    <div className="flex flex-wrap gap-2">
      {digits && (
        <>
          <a className="btn-secondary btn-sm" href={`tel:${digits}`}>
            <Phone className="h-4 w-4" /> Call
          </a>
          <a className="btn-secondary btn-sm" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
        </>
      )}
      {email && (
        <a className="btn-secondary btn-sm" href={`mailto:${email}`}>
          <Mail className="h-4 w-4" /> Email
        </a>
      )}
    </div>
  );
}
