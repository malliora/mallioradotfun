import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainShellProvider } from '@/contexts/MainShellContext';
import type { MainShellContextValue } from '@/contexts/MainShellContext';
import { theme } from '@/theme/theme';

interface MainShellProps {
  readonly sidebar: React.ReactNode;
  readonly children: React.ReactNode;
  readonly rightPanel?: React.ReactNode;
}

export function MainShell({ sidebar, children, rightPanel }: MainShellProps) {
  const { width } = useWindowDimensions();
  const isMobile = width < theme.layout.mobileBreakpoint;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(false);

  React.useEffect(() => {
    if (!isMobile) {
      setSidebarOpen(false);
      setRightPanelOpen(false);
    }
  }, [isMobile]);

  const contextValue = useMemo<MainShellContextValue>(() => {
    return {
      isMobile,
      isSidebarOpen: isMobile ? sidebarOpen : true,
      isRightPanelOpen: isMobile ? rightPanelOpen : Boolean(rightPanel),
      toggleSidebar: () => {
        if (!isMobile) {
          return;
        }
        setSidebarOpen((prev) => !prev);
      },
      toggleRightPanel: () => {
        if (!isMobile) {
          return;
        }
        if (rightPanel) {
          setRightPanelOpen((prev) => !prev);
        }
      },
      closeSidebar: () => setSidebarOpen(false),
      closeRightPanel: () => setRightPanelOpen(false),
    };
  }, [isMobile, sidebarOpen, rightPanelOpen, rightPanel]);

  const showSidebar = !isMobile || sidebarOpen;
  const showRightPanel = Boolean(rightPanel) && (!isMobile || rightPanelOpen);

  return (
    <MainShellProvider value={contextValue}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.container}>
          {showSidebar ? (
            <View
              style={[styles.sidebar, isMobile ? styles.sidebarMobile : styles.sidebarDesktop]}
            >
              {sidebar}
            </View>
          ) : null}

          <View style={styles.contentContainer}>{children}</View>

          {showRightPanel ? (
            <View style={[styles.rightPanel, isMobile ? styles.rightPanelMobile : styles.rightPanelDesktop]}>
              {rightPanel}
            </View>
          ) : null}
        </View>

        {isMobile && (sidebarOpen || rightPanelOpen) ? (
          <Pressable
            onPress={() => {
              setSidebarOpen(false);
              setRightPanelOpen(false);
            }}
            style={styles.overlay}
            accessibilityRole="button"
            accessibilityLabel="Close panels"
            accessibilityHint="Closes the sidebar or right panel"
          />
        ) : null}
      </SafeAreaView>
    </MainShellProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  container: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
  },
  sidebar: {
    backgroundColor: theme.colors.surface,
    borderRightColor: theme.colors.border,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  sidebarDesktop: {
    width: theme.layout.sidebarWidth,
  },
  sidebarMobile: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: Math.min(theme.layout.sidebarWidth + 40, 320),
    zIndex: 10,
    shadowColor: theme.shadows.md.shadowColor,
    shadowOpacity: theme.shadows.md.shadowOpacity,
    shadowOffset: theme.shadows.md.shadowOffset,
    shadowRadius: theme.shadows.md.shadowRadius,
    elevation: theme.shadows.md.elevation,
  },
  contentContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  rightPanel: {
    backgroundColor: theme.colors.surface,
    borderLeftColor: theme.colors.border,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  rightPanelDesktop: {
    width: theme.layout.rightPanelWidth,
  },
  rightPanelMobile: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: Math.min(theme.layout.rightPanelWidth + 40, 340),
    zIndex: 10,
    shadowColor: theme.shadows.md.shadowColor,
    shadowOpacity: theme.shadows.md.shadowOpacity,
    shadowOffset: theme.shadows.md.shadowOffset,
    shadowRadius: theme.shadows.md.shadowRadius,
    elevation: theme.shadows.md.elevation,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.colors.overlay,
    zIndex: 5,
  },
});

export default MainShell;

