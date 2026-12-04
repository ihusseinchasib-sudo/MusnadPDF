/**
 * Helper to dispatch non-intrusive floating toast messages across the app
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export function showToast(message: string, type: ToastType = 'info'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('hudhud_toast', {
        detail: { message, type }
      })
    );
  }
}
