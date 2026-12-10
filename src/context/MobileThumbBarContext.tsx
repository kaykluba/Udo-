import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

export interface MobileThumbAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  testId?: string;
}

export interface MobileThumbBackAction {
  label?: string;
  onClick: () => void;
  testId?: string;
}

export interface MobileThumbBarConfig {
  back?: MobileThumbBackAction;
  primary?: MobileThumbAction;
  secondary?: MobileThumbAction;
}

interface ThumbBarSnapshot {
  hasBack: boolean;
  backLabel: string;
  backTestId?: string;
  hasPrimary: boolean;
  primaryLabel: string;
  primaryDisabled: boolean;
  primaryLoading: boolean;
  primaryTestId?: string;
  hasSecondary: boolean;
  secondaryLabel: string;
  secondaryDisabled: boolean;
  secondaryTestId?: string;
}

interface ThumbBarHandlers {
  onBack?: () => void;
  onPrimary?: () => void;
  primaryIcon?: React.ReactNode;
  onSecondary?: () => void;
  secondaryIcon?: React.ReactNode;
}

type ThumbBarHandlersRef = React.MutableRefObject<ThumbBarHandlers>;

interface MobileThumbBarActionsValue {
  getHandlers: () => ThumbBarHandlers;
  setActive: (
    ownerId: symbol,
    snapshot: ThumbBarSnapshot | null,
    handlersRef: ThumbBarHandlersRef
  ) => void;
  clearActive: (ownerId: symbol) => void;
}

const MobileThumbBarStateContext = createContext<ThumbBarSnapshot | null>(null);
const MobileThumbBarActionsContext = createContext<MobileThumbBarActionsValue | null>(null);

function toSnapshot(config: MobileThumbBarConfig | null): ThumbBarSnapshot | null {
  if (!config || (!config.back && !config.primary && !config.secondary)) {
    return null;
  }
  return {
    hasBack: Boolean(config.back),
    backLabel: config.back?.label || 'Back',
    backTestId: config.back?.testId,
    hasPrimary: Boolean(config.primary),
    primaryLabel: config.primary?.label || '',
    primaryDisabled: Boolean(config.primary?.disabled),
    primaryLoading: Boolean(config.primary?.loading),
    primaryTestId: config.primary?.testId,
    hasSecondary: Boolean(config.secondary),
    secondaryLabel: config.secondary?.label || '',
    secondaryDisabled: Boolean(config.secondary?.disabled),
    secondaryTestId: config.secondary?.testId,
  };
}

function snapshotsEqual(a: ThumbBarSnapshot | null, b: ThumbBarSnapshot | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.hasBack === b.hasBack &&
    a.backLabel === b.backLabel &&
    a.backTestId === b.backTestId &&
    a.hasPrimary === b.hasPrimary &&
    a.primaryLabel === b.primaryLabel &&
    a.primaryDisabled === b.primaryDisabled &&
    a.primaryLoading === b.primaryLoading &&
    a.primaryTestId === b.primaryTestId &&
    a.hasSecondary === b.hasSecondary &&
    a.secondaryLabel === b.secondaryLabel &&
    a.secondaryDisabled === b.secondaryDisabled &&
    a.secondaryTestId === b.secondaryTestId
  );
}

export const MobileThumbBarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<ThumbBarSnapshot | null>(null);
  const ownerRef = useRef<symbol | null>(null);
  const activeHandlersRef = useRef<ThumbBarHandlersRef | null>(null);

  const actions = React.useMemo<MobileThumbBarActionsValue>(
    () => ({
      getHandlers: () => activeHandlersRef.current?.current ?? {},
      setActive: (ownerId, nextSnapshot, handlersRef) => {
        if (!nextSnapshot) {
          if (ownerRef.current === ownerId) {
            ownerRef.current = null;
            activeHandlersRef.current = null;
            setSnapshot((prev) => (prev === null ? prev : null));
          }
          return;
        }
        ownerRef.current = ownerId;
        activeHandlersRef.current = handlersRef;
        setSnapshot((prev) => (snapshotsEqual(prev, nextSnapshot) ? prev : nextSnapshot));
      },
      clearActive: (ownerId) => {
        if (ownerRef.current === ownerId) {
          ownerRef.current = null;
          activeHandlersRef.current = null;
          setSnapshot((prev) => (prev === null ? prev : null));
        }
      },
    }),
    []
  );

  return (
    <MobileThumbBarActionsContext.Provider value={actions}>
      <MobileThumbBarStateContext.Provider value={snapshot}>
        {children}
      </MobileThumbBarStateContext.Provider>
    </MobileThumbBarActionsContext.Provider>
  );
};

export function useMobileThumbBarState(): {
  snapshot: ThumbBarSnapshot | null;
  getHandlers: () => ThumbBarHandlers;
} | null {
  const snapshot = useContext(MobileThumbBarStateContext);
  const actions = useContext(MobileThumbBarActionsContext);
  if (!actions) return null;
  return { snapshot, getHandlers: actions.getHandlers };
}

/**
 * Registers contextual mobile-only (lg:hidden) bottom thumb-bar actions for the active view.
 * Keeps callback handlers fresh across keystrokes without triggering re-render loops.
 */
export function useMobileThumbBar(config: MobileThumbBarConfig | null) {
  const actions = useContext(MobileThumbBarActionsContext);
  const ownerRef = useRef<symbol | null>(null);
  if (!ownerRef.current) {
    ownerRef.current = Symbol('thumb-bar-owner');
  }
  const ownerId = ownerRef.current;

  const nextSnapshot = toSnapshot(config);
  const depKey = nextSnapshot ? JSON.stringify(nextSnapshot) : 'null';

  const latestHandlersRef = useRef<ThumbBarHandlers>({});
  latestHandlersRef.current = {
    onBack: config?.back?.onClick,
    onPrimary: config?.primary?.onClick,
    primaryIcon: config?.primary?.icon,
    onSecondary: config?.secondary?.onClick,
    secondaryIcon: config?.secondary?.icon,
  };

  useEffect(() => {
    if (!actions) return;
    actions.setActive(ownerId, nextSnapshot, latestHandlersRef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions, ownerId, depKey]);

  useEffect(() => {
    if (!actions) return;
    return () => {
      actions.clearActive(ownerId);
    };
  }, [actions, ownerId]);
}
