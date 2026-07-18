import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MoraNavIcon } from './MoraNavIcon';
import type { AppTab } from './types';

type Props = { activeTab: AppTab; onCreate: () => void; onTabChange: (tab: AppTab) => void };
type Item = { label: string; tab: AppTab; accent: string };

const items: Item[] = [
  { tab: 'home', label: 'akış', accent: '#C9788A' },
  { tab: 'discover', label: 'keşfet', accent: '#C48B59' },
  { tab: 'search', label: 'ara', accent: '#658FA4' },
  { tab: 'hevra', label: 'hevra', accent: '#8D6BA7' },
  { tab: 'inbox', label: 'mesaj', accent: '#7186AB' },
  { tab: 'profile', label: 'ben', accent: '#5F5969' },
];

export function BottomNavigation({ activeTab, onCreate, onTabChange }: Props) {
  return <View style={styles.shell}>
    <View style={styles.sideGroup}>{items.slice(0, 3).map((item) => <NavItem key={item.tab} item={item} active={activeTab === item.tab} onPress={() => onTabChange(item.tab)} />)}</View>
    <Pressable accessibilityRole="button" accessibilityLabel="Yeni an paylaş" style={styles.createButton} onPress={onCreate}><Text style={styles.createSymbol}>+</Text></Pressable>
    <View style={styles.sideGroup}>{items.slice(3).map((item) => <NavItem key={item.tab} item={item} active={activeTab === item.tab} onPress={() => onTabChange(item.tab)} />)}</View>
  </View>;
}

function NavItem({ item, active, onPress }: { item: Item; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} style={[styles.navItem, active && { backgroundColor: item.accent + '14' }]} onPress={onPress}>
    <MoraNavIcon tab={item.tab} active={active} color={item.accent} />
    <Text style={[styles.navLabel, active && { color: '#393244', fontWeight: '800' }]}>{item.label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  shell: { height: 70, marginHorizontal: 16, paddingHorizontal: 9, borderRadius: 27, backgroundColor: 'rgba(255,255,255,.96)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#6A6273', shadowOpacity: .14, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 7 },
  sideGroup: { flex: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
  navItem: { width: 39, height: 51, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  navLabel: { color: '#AAA3B0', fontSize: 7.5, marginTop: 3.5, letterSpacing: .05 },
  createButton: { height: 51, width: 51, borderRadius: 26, backgroundColor: '#39314F', justifyContent: 'center', alignItems: 'center', marginTop: -27, borderWidth: 3, borderColor: '#F7F3F6', shadowColor: '#322B42', shadowOpacity: .26, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } },
  createSymbol: { color: '#FFF9F8', fontSize: 29, fontWeight: '200', marginTop: -2 },
});
