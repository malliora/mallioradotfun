import React, { createContext, useContext } from 'react';

export interface MainShellContextValue {
  readonly isMobile: boolean;
  readonly isSidebarOpen: boolean;
  readonly isRightPanelOpen: boolean;
  readonly toggleSidebar: () => void;
  readonly toggleRightPanel: () => void;
  readonly closeSidebar: () => void;
  readonly closeRightPanel: () => void;
}

const MainShellContext = createContext<MainShellContextValue | undefined>(undefined);

export const MainShellProvider = MainShellContext.Provider;

export function useMainShell(): MainShellContextValue {
  const context = useContext(MainShellContext);

  if (!context) {
    throw new Error('useMainShell must be used within a MainShellProvider');
  }

  return context;
}

