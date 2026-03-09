
export enum UserRole {
  ADMIN = 'admin',
  SECRETARY = 'secretary',
  SUPERADMIN = 'superadmin'
}

export interface DayHours {
  open: string;
  close: string;
  lunchStart?: string;
  lunchEnd?: string;
  hasLunchBreak?: boolean;
  active: boolean;
}

export interface BusinessHours {
  [key: string]: DayHours;
}

export interface Tenant {
  id: string;
  name: string;
  ownerId: string;
  ownerEmail?: string;
  createdAt: any;
  plan: 'trial' | 'starter' | 'pro' | 'business';
  businessHours: BusinessHours;
  currency: string;
  status?: 'active' | 'suspended';
  // Configurações do WhatsApp
  whatsappNumberId?: string;
  whatsappToken?: string;
  whatsappVerifyToken?: string;
  // Configurações Whapi (Alternativa ao Meta)
  whapiToken?: string;
  whapiChannelId?: string;
  useWhapi?: boolean;
}

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  email?: string;
  phone?: string;
  whatsappId?: string;
  genderPreference?: 'senhor' | 'senhora' | 'neutro';
  birthday?: string;
  leadSource?: string;
  notes?: string;
  totalAppointments: number;
  lastVisit?: any;
  createdAt: any;
  updatedAt?: any;
}

export interface Service {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  durationMinutes: number;
  price: number;
  active: boolean;
}

export interface Appointment {
  id: string;
  tenantId: string;
  customerId: string;
  customerName: string;
  serviceId: string;
  startTime: any;
  endTime: any;
  status: 'pending' | 'confirmed' | 'cancelled';
  notes?: string;
  price?: number;
  paid?: boolean;
  leadSource?: string;
}

export interface AIIntentResponse {
  intent: 'check_availability' | 'check_price' | 'book_appointment' | 'cancel_appointment' | 'reschedule_appointment' | 'general_query' | 'unknown' | 'update_customer' | 'talk_to_attendant';
  serviceId?: string;
  appointmentId?: string;
  datetime?: string;
  customerData?: {
    name?: string;
    genderPreference?: string;
    birthday?: string;
    leadSource?: string;
    notes?: string;
  };
  naturalReply: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: any;
}

export interface KnowledgeBaseEntry {
  id: string;
  content: string;
  tags?: string[];
  createdAt: any;
}

export interface Activity {
  id: string;
  customerId: string;
  customerName: string;
  action: 'booking' | 'cancellation' | 'rescheduling' | 'profile_update' | 'manual_intervention';
  details: string;
  timestamp: any;
}
