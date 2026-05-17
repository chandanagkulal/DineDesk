// Debug: Confirm app is mounting
console.log('DEBUG: App.tsx is mounting');
/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import { ThemeProvider } from './src/theme/ThemeContext';
import { ToastProvider } from './src/components/ToastContext';
import RootNavigator from './src/navigation/RootNavigator';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <RootNavigator />
      </ToastProvider>
    </ThemeProvider>
  );
}
