import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addNetworkStateListener } from 'expo-network';
import { getDishes, getMeals, getReactions } from '../lib/db';
import { applyUpdate, checkForUpdate, loadFoods } from '../lib/compounds';
import { C, T } from '../lib/ui';
import { Wordmark } from '../components/Wordmark';
import Hero from '../components/Hero';
import LogCard from '../components/LogCard';
import Suspects from '../components/Suspects';
import YearWheel from '../components/YearWheel';
import History, { FIRST_PAGE, PAGE } from '../components/History';
import UpdateSheet from '../components/UpdateSheet';

const load = () => ({ meals: getMeals(), reactions: getReactions(), db: loadFoods(), myDishes: getDishes() });

// Check on launch and every time the phone comes back online; ask once per version per app session.
function useDatabaseUpdate() {
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    let asked = 0;
    const check = async () => {
      const u = await checkForUpdate();
      if (!u || u.version <= asked) return;
      asked = u.version;
      setUpdate(u);
    };
    check();
    const sub = addNetworkStateListener(s => s.isConnected && s.isInternetReachable !== false && check());
    return () => sub.remove();
  }, []);
  return [update, setUpdate];
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(load);
  const reload = useCallback(() => setData(load()), []);
  const [update, setUpdate] = useDatabaseUpdate();
  const scroller = useRef(null);
  // History pages: "load more" adds a page; "show less" goes back to the first page and back up to the heading.
  const [histLimit, setHistLimit] = useState(FIRST_PAGE);
  const histY = useRef(0);
  const showLess = () => { setHistLimit(FIRST_PAGE); scroller.current?.scrollTo({ y: Math.max(0, histY.current - insets.top - 8), animated: false }); };
  const logY = useRef(0);
  // Typing opens the keyboard over the suggestions, so bring the log card to the top.
  const focusLog = useCallback(() => scroller.current?.scrollTo({ y: Math.max(0, logY.current - insets.top - 8) }), [insets.top]);
  // The keyboard can reopen without a new focus (hidden with back, then the field tapped again), so also scroll when it shows.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => { if (TextInput.State.currentlyFocusedInput()) focusLog(); });
    return () => sub.remove();
  }, [focusLog]);
  const today = new Date().toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase();

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView ref={scroller} style={{ backgroundColor: C.paper }} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 48, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 12 }}>
          <Wordmark width={96} />
          <Text style={T.label}>{today}</Text>
        </View>

        <Hero meals={data.meals} reactions={data.reactions} />
        <View onLayout={e => { logY.current = e.nativeEvent.layout.y; }}>
          <LogCard meals={data.meals} db={data.db} myDishes={data.myDishes} onSaved={reload} onFocus={focusLog} />
        </View>
        <Suspects meals={data.meals} reactions={data.reactions} db={data.db} />
        <YearWheel meals={data.meals} reactions={data.reactions} />
        <View onLayout={e => { histY.current = e.nativeEvent.layout.y; }}>
          <History meals={data.meals} reactions={data.reactions} myDishes={data.myDishes} db={data.db} onDeleted={reload}
            limit={histLimit} onMore={() => setHistLimit(l => l + PAGE)} onLess={showLess} />
        </View>

        <View style={{ paddingHorizontal: 8, paddingTop: 32, gap: 6 }}>
          <Text style={[T.mono, { fontSize: 12 }]}>database v{data.db.version} · {Object.keys(data.db.foods).length} foods · {Object.keys(data.db.dishes || {}).length} dishes</Text>
          <Text style={[T.label, { fontSize: 12, lineHeight: 18 }]}>Patterns, not a diagnosis. Trouble breathing or swelling: get emergency care.</Text>
        </View>
      </ScrollView>

      {/* Paper strip so content doesn't scroll under the status bar icons. */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: C.paper }} />

      <UpdateSheet update={update} current={data.db} onLater={() => setUpdate(null)}
        onApply={() => { applyUpdate(update); setUpdate(null); reload(); }} />
    </KeyboardAvoidingView>
  );
}
