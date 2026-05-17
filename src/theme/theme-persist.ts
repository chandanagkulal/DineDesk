import AsyncStorage from '@react-native-async-storage/async-storage';

export const THEME_KEY = 'APP_THEME_IS_DARK';

export async function saveTheme(isDark: boolean) {
  try {
    await AsyncStorage.setItem(THEME_KEY, isDark ? '1' : '0');
  } catch {}
}

export async function loadTheme(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(THEME_KEY);
    return value === '1';
  } catch {
    return false;
  }
}
