import { setGameSavedListener } from '../game/persist'
import { setPartnerService } from '../services/partner'
import { setPaymentSaveListener } from '../services/payment'
import { isApiEnabled } from './client'
import { flushPaymentJournal, recordPayment } from './paymentJournal'
import {
  applyPendingRestore,
  flushProgressBackup,
  restoreProgressIfEmpty,
  scheduleProgressBackup,
} from './progressSync'
import { RemotePartnerService } from './RemotePartnerService'

/**
 * Connects the app to the backend when VITE_API_URL is set.
 * Without it nothing changes: the game stays fully local/offline.
 */
export async function connectBackend(): Promise<void> {
  if (!isApiEnabled()) return
  setPartnerService(new RemotePartnerService())
  setPaymentSaveListener(recordPayment)
  setGameSavedListener(scheduleProgressBackup)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushProgressBackup()
    else void flushPaymentJournal()
  })
  window.addEventListener('online', () => void flushPaymentJournal())
  if (!applyPendingRestore()) await restoreProgressIfEmpty()
  void flushPaymentJournal()
}
