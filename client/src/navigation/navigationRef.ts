import { createNavigationContainerRef, CommonActions } from '@react-navigation/native';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** Reset root stack to Main tabs with Community (Feed) focused. */
export function resetToCommunityFeed(): void {
    if (!navigationRef.isReady()) {
        return;
    }
    const state = navigationRef.getRootState();
    const hasMainRoute = state?.routeNames?.includes('Main');
    if (!hasMainRoute) {
        return;
    }
    navigationRef.dispatch(
        CommonActions.reset({
            index: 0,
            routes: [
                {
                    name: 'Main',
                    state: {
                        routes: [{ name: 'Feed' }],
                        index: 0,
                    },
                },
            ],
        })
    );
}
