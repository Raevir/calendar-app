import { ReactNode, useEffect, useState } from 'react';
import ReactDOM from 'react-dom';

const PortalModal = ({ children } : { children: ReactNode}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  return mounted ? ReactDOM.createPortal(
    children,
    document.body
  ) : null;
};

export default PortalModal;