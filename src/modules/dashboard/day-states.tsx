import type { ReactNode } from 'react'
import { Check, CircleAlert, Clock, Minus, X } from 'lucide-react'
import type { DayState } from '@/api/dashboard'

/** A checklist day's square: a colour and a sign for each state, so neither is needed alone. */
export const STATES: Array<{ state: DayState; label: string; icon: ReactNode }> = [
  { state: 'approved', label: 'Approved', icon: <Check size={14} /> },
  { state: 'waiting', label: 'Waiting for approval', icon: <Clock size={13} /> },
  { state: 'unapproved', label: 'Not approved in time', icon: <Minus size={14} /> },
  { state: 'rejected', label: 'Rejected', icon: <CircleAlert size={13} /> },
  { state: 'missed', label: 'Missed', icon: <X size={14} /> },
  { state: 'open', label: 'Not submitted yet', icon: null },
  { state: 'off', label: 'Day off', icon: null },
]
