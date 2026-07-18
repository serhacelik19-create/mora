import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomNavigation } from '../../src/modules/app-shell/BottomNavigation';
import type { AppTab } from '../../src/modules/app-shell/types';
import { useUI } from '../../src/context/UIContext';

export default function TabsLayout() {
  const { openComposer, tabBarVisible } = useUI();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
      tabBar={(props) => {
        const { state, navigation } = props;
        const activeRoute = state.routes[state.index];
        // map 'index' back to 'home' tab
        const activeTab = activeRoute.name === 'index' ? 'home' : (activeRoute.name as AppTab);

        const handleTabChange = (tab: AppTab) => {
          const routeName = tab === 'home' ? 'index' : tab;
          navigation.navigate(routeName);
        };

        if (!tabBarVisible) return null;

        return (
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: 'transparent',
            paddingBottom: insets.bottom > 0 ? 10 : 14,
          }}>
            <BottomNavigation
              activeTab={activeTab}
              onCreate={() => openComposer('moment')}
              onTabChange={handleTabChange}
            />
          </View>
        );
      }}
    />
  );
}

