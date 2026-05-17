
import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet, SafeAreaView } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

interface TabItem {
  id: string;
  label: string;
  icon: string;
  screen?: string;
}

interface BottomNavProps {
  tabs: TabItem[];
  activeTab: string;
  onTabPress: (tabId: string) => void;
}

export const BottomNavigation: React.FC<BottomNavProps> = ({
  tabs,
  activeTab,
  onTabPress,
}) => {
  const { colors } = useTheme();

  // Map tab icon keys to MaterialCommunityIcons names
  const iconMap: { [key: string]: string } = {
    home: 'home',
    dashboard: 'view-dashboard',
    menu: 'silverware-fork-knife',
    orders: 'clipboard-list',
    wallet: 'wallet',
    profile: 'account-circle',
    wishlist: 'heart',
    notifications: 'bell',
    add: 'cart-plus',
    edit: 'pencil',
    delete: 'delete',
    report: 'chart-bar',
    feedback: 'message-text',
    settings: 'cog',
    users: 'account-group',
    chart: 'chart-line',
    sales: 'cash-multiple',
    star: 'star',
    theme: 'theme-light-dark',
    logout: 'logout',
  };
  const getIcon = (icon: string, focused: boolean) => {
    const iconName = iconMap[icon] || 'help-circle-outline';
    return (
      <MaterialCommunityIcons
        name={iconName}
        size={22}
        color={focused ? '#8B5CF6' : colors.textSecondary} // purple for active
        style={{ marginBottom: 2 }}
      />
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.surface }]}> 
      <View style={[styles.navBar, { backgroundColor: colors.surface, shadowColor: colors.text }]}> 
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={styles.tabItem}
              onPress={() => onTabPress(tab.id)}
              activeOpacity={0.7}
            >
              <View style={styles.iconContainer}>
                {getIcon(tab.icon, isActive)}
              </View>
              {/* Remove label text, only show icon */}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 0,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    height: 60,
    elevation: 8,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  activeTab: {
    // Optionally style the active tab
  },
  iconContainer: {
    marginBottom: 2,
  },
  label: {
    fontSize: 10,
    fontWeight: '500',
  },
});
