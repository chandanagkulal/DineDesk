import React, { createContext, useContext, useState, useCallback } from 'react';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

interface ToastContextType {
  showToast: (message: string, type?: ToastType, autoHideDuration?: number) => void;
}

export const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const [autoHideDuration, setAutoHideDuration] = useState(4000);
  const showToast = useCallback((msg: string, t: ToastType = 'info', duration = 4000) => {
    setMessage(msg);
    setType(t);
    setAutoHideDuration(duration);
    setVisible(true);
  }, []);
  const handleDismiss = () => setVisible(false);
  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* NotificationToast is imported in App.tsx */}
    </ToastContext.Provider>
  );
};
