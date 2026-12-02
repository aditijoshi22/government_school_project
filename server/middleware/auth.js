import jwt from 'jsonwebtoken';
import { getFirebaseAuth, isFirebaseReady } from '../firebase.js';

const JWT_SECRET = process.env.JWT_SECRET || 'zphs-super-secret-jwt-key-2026';

export async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access token required' });
  }

  // 1. Try local JWT token verification
  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.user = user;
    return next();
  } catch (jwtErr) {
    // 2. If JWT fails, attempt Firebase ID Token verification if Firebase is ready
    if (isFirebaseReady()) {
      try {
        const decodedFirebase = await getFirebaseAuth().verifyIdToken(token);
        req.user = {
          id: decodedFirebase.userId || decodedFirebase.uid,
          username: decodedFirebase.name || decodedFirebase.email,
          email: decodedFirebase.email,
          role: decodedFirebase.role || 'student_parent',
          section_id: decodedFirebase.section_id || null,
          firebaseUid: decodedFirebase.uid
        };
        return next();
      } catch (fbErr) {
        return res.status(403).json({ success: false, message: 'Invalid or expired Firebase/JWT token' });
      }
    }

    return res.status(403).json({ success: false, message: 'Invalid or expired token' });
  }
}

export function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized: Authentication required' });
    }
    const userRole = req.user.role;
    const isAllowed = roles.some(r => {
      const target = r.toLowerCase();
      if (target === 'admin') return ['super_admin', 'section_admin', 'admin'].includes(userRole);
      if (target === 'student') return ['student_parent', 'student'].includes(userRole);
      return target === userRole;
    });

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Insufficient permissions for this action'
      });
    }
    next();
  };
}

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      section_id: user.section_id,
      email: user.email
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export async function generateFirebaseCustomToken(user) {
  if (!isFirebaseReady()) return null;
  try {
    const auth = getFirebaseAuth();
    const uid = `user_${user.id}`;
    const customToken = await auth.createCustomToken(uid, {
      role: user.role,
      section_id: user.section_id,
      userId: user.id
    });
    return customToken;
  } catch (err) {
    console.warn('[Firebase Auth] Failed to generate custom token:', err.message);
    return null;
  }
}
