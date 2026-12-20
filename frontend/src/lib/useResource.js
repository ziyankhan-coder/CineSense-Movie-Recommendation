import { useEffect, useState } from 'react';
import { api } from './api';

export function useResource(path) {
  const [state, setState] = useState({ path: null, pending: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState({ path, pending: true });
    api(path, { signal: controller.signal }).then(data => {
      if (!controller.signal.aborted) setState({ path, data, pending: false });
    }).catch(error => {
      if (!controller.signal.aborted) setState({ path, error, pending: false });
    });
    return () => controller.abort();
  }, [path, revision]);
  if (!path) return {};
  return { ...(state.path === path ? state : { pending: true }), refresh: () => setRevision(value => value + 1) };
}

export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
