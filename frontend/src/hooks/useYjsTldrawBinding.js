import { useEffect, useRef } from "react";
import * as Y from "yjs";

export function useYjsTldrawBinding(editor, yMap) {
  const isLocalYjsRef = useRef(false);

  useEffect(() => {
    if (!editor || !yMap) return;

    const localPageId = editor.getCurrentPageId();

    // ── Initial load: Y.Map → Tldraw ──
    const recordsToLoad = [];
    const syncedPageIds = [];
    for (const [key, value] of yMap) {
      if (key.startsWith("instance_presence:") || key.startsWith("instance:")) continue;
      try {
        const record = JSON.parse(value);
        recordsToLoad.push(record);
        if (record.typeName === "page") syncedPageIds.push(record.id);
      } catch (e) { /* skip unparseable */ }
    }

    if (recordsToLoad.length > 0) {
      editor.store.mergeRemoteChanges(() => {
        const processed = recordsToLoad.map(record => {
          if (record.parentId?.startsWith("page:") && !syncedPageIds.includes(record.parentId)) {
            return { ...record, parentId: localPageId };
          }
          return record;
        });
        editor.store.put(processed);
      });
      if (syncedPageIds.length > 0 && !syncedPageIds.includes(editor.getCurrentPageId())) {
        setTimeout(() => editor.setCurrentPage(syncedPageIds[0]), 0);
      }
    }

    // ── Remote: Y.Map → Tldraw ──
    const onYMapObserve = (event) => {
      if (isLocalYjsRef.current) return;
      if (window.__suppressYMapObserve) return;
      if (!event.keysChanged) return;

      const toPut = [];
      const toRemove = [];

      for (const key of event.keysChanged) {
        if (key.startsWith("instance_presence:") || key.startsWith("instance:")) continue;
        const change = event.changes.keys.get(key);
        if (!change) continue;

        if (change.action === "delete") {
          toRemove.push(key);
        } else {
          const val = yMap.get(key);
          if (val) {
            try {
              const record = JSON.parse(val);
              toPut.push(record);
            } catch (e) { /* skip */ }
          }
        }
      }

      if (toPut.length > 0 || toRemove.length > 0) {
        editor.store.mergeRemoteChanges(() => {
          if (toRemove.length > 0) editor.store.remove(toRemove);
          if (toPut.length > 0) editor.store.put(toPut);
        });
      }
    };
    yMap.observe(onYMapObserve);

    // ── Local: Tldraw → Y.Map ──
    const onStoreChange = (entry) => {
      if (entry.source !== "user") return;
      const { changes } = entry;
      if (!changes) return;

      isLocalYjsRef.current = true;
      window.__suppressYMapObserve = true;
      try {
        Y.transact(yMap.doc, () => {
          for (const [id, record] of Object.entries(changes.added)) {
            if (id.startsWith("instance:") || id.startsWith("instance_presence:")) continue;
            yMap.set(id, JSON.stringify(record));
          }
          for (const [, [from, to]] of Object.entries(changes.updated)) {
            if (to.id.startsWith("instance:") || to.id.startsWith("instance_presence:")) continue;
            yMap.set(to.id, JSON.stringify(to));
          }
          for (const [id] of Object.entries(changes.removed)) {
            if (id.startsWith("instance:") || id.startsWith("instance_presence:")) continue;
            yMap.delete(id);
          }
        });
      } catch (e) {
        console.error("Failed to sync to Yjs:", e);
      } finally {
        window.__suppressYMapObserve = false;
        isLocalYjsRef.current = false;
      }
    };
    const removeListener = editor.store.listen(onStoreChange, {
      source: "user",
      scope: "document",
    });

    return () => {
      removeListener();
      yMap.unobserve(onYMapObserve);
    };
  }, [editor, yMap]);
}

export default useYjsTldrawBinding;
