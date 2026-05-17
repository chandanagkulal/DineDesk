
import React from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, ScrollView } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '../../theme/ThemeContext';

const { width } = Dimensions.get('window');


interface SuperCoinsTabProps {
  superCoins: number;
  onInfoPress?: () => void;
  openDrawer?: () => void;
}

const SuperCoinsTab: React.FC<SuperCoinsTabProps> = ({ superCoins, onInfoPress, openDrawer }) => {
  const { colors, isDark } = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: 32 }}>
      {/* Header Section */}
      <View style={{ marginTop: 24, marginBottom: 10, alignItems: 'flex-start', paddingHorizontal: 24 }}>
        <TouchableOpacity onPress={typeof openDrawer === 'function' ? openDrawer : undefined} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center', elevation: 3, marginBottom: 28 }}>
          <Text style={{ fontSize: 28, color: colors.surface, fontWeight: 'bold' }}>☰</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 32, fontWeight: '800', color: colors.text, marginBottom: 12, textAlign: 'left' }}>SuperCoins</Text>
        <Text style={{ fontSize: 16, color: colors.textSecondary, fontWeight: '500', marginBottom: 28, textAlign: 'left' }}>Your loyalty rewards for every ₹250 spent</Text>
      </View>
      <View style={styles.cardShadow}>
        <View style={[styles.balanceCard, { backgroundColor: colors.primary, shadowColor: colors.shadow }]}> 
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View>
              <Text style={styles.cardTitle}>SuperCoins Balance</Text>
              <Text style={styles.balance}>{superCoins}</Text>
            </View>
            <View style={[styles.starIconWrap, { backgroundColor: isDark ? colors.warning : '#FDCB5A' }] }>
              <MaterialCommunityIcons name="star" size={36} color={colors.surface} />
            </View>
          </View>
          <TouchableOpacity style={[styles.earnInfo, { backgroundColor: isDark ? colors.surface + '22' : '#fff2' }]} onPress={onInfoPress} activeOpacity={0.8}>
            <Text style={styles.earnInfoText}>Spend ₹250 to earn 10 points</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={[styles.infoCard, { alignItems: 'flex-start', borderLeftWidth: 4, borderLeftColor: colors.primary, backgroundColor: colors.surface, paddingLeft: 16 }]}> 
        <Text style={[styles.infoTitle, { textAlign: 'left', color: colors.text }]}>Earn Rewards</Text>
        <Text style={[styles.infoText, { textAlign: 'left', color: colors.textSecondary }]}>Get 10 SuperCoins for every ₹250 spent. Use them to save on your next order!</Text>
        <Text style={[styles.infoTitle, { textAlign: 'left', color: colors.text }]}>How it works</Text>
        <Text style={[styles.infoText, { textAlign: 'left', color: colors.textSecondary }]}>• Every ₹250 spent = 10 SuperCoins.{"\n"}
    • SuperCoins are automatically applied at checkout.{"\n"}
    • No manual redemption needed.{"\n"}
    • Coins never expire as long as you order at least once every 6 months.</Text>
      </View>
    </ScrollView>
  );
};

export default SuperCoinsTab;

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    // color: '#3B2667',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    // color: '#888',
    marginBottom: 16,
  },
  cardShadow: {
    alignItems: 'center',
    marginBottom: 24,
  },
  balanceCard: {
    width: width - 32,
    // backgroundColor: '#7F53AC', // fallback for RN
    borderRadius: 24,
    padding: 28,
    marginBottom: 8,
    // shadowColor: '#7F53AC',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  cardTitle: {
    // color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  balance: {
    // color: '#fff',
    fontSize: 40,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  starIconWrap: {
    // backgroundColor: '#FDCB5A',
    borderRadius: 16,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earnInfo: {
    // backgroundColor: '#fff2',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
    marginTop: 16,
  },
  earnInfoText: {
    // color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  infoCard: {
    // backgroundColor: '#F5F3FF',
    borderRadius: 18,
    marginHorizontal: 16,
    padding: 20,
    marginTop: 8,
  },
  infoTitle: {
    fontWeight: 'bold',
    fontSize: 17,
    // color: '#3B2667',
    marginTop: 10,
    marginBottom: 2,
  },
  infoText: {
    // color: '#444',
    fontSize: 15,
    marginBottom: 4,
  },
});
