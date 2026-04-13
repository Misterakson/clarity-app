import { sql } from "./db"
import { cookies } from "next/headers"
import bcrypt from "bcryptjs"
import { v4 as uuidv4 } from "uuid"

const SESSION_COOKIE_NAME = "clarity_session"
const SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000 // 30 days

export interface User {
  id: string
  email: string
  name: string | null
  created_at: Date
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function createUser(email: string, password: string, name?: string): Promise<User | null> {
  const passwordHash = await hashPassword(password)
  const id = uuidv4()
  
  try {
    const result = await sql`
      INSERT INTO users (id, email, password_hash, name)
      VALUES (${id}, ${email.toLowerCase()}, ${passwordHash}, ${name || null})
      RETURNING id, email, name, created_at
    `
    return result[0] as User
  } catch (error: unknown) {
    // Unique constraint violation (email already exists)
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      return null
    }
    throw error
  }
}

export async function getUserByEmail(email: string): Promise<(User & { password_hash: string }) | null> {
  const result = await sql`
    SELECT id, email, password_hash, name, created_at
    FROM users
    WHERE email = ${email.toLowerCase()}
  `
  return result[0] as (User & { password_hash: string }) | null
}

export async function createSession(userId: string): Promise<string> {
  const token = uuidv4()
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE)
  
  await sql`
    INSERT INTO auth_sessions (token, user_id, expires_at)
    VALUES (${token}, ${userId}, ${expiresAt.toISOString()})
  `
  
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE / 1000,
    path: "/",
  })
  
  return token
}

export async function getSession(): Promise<User | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  
  if (!token) return null
  
  const result = await sql`
    SELECT u.id, u.email, u.name, u.created_at
    FROM auth_sessions s
    JOIN users u ON s.user_id = u.id
    WHERE s.token = ${token}
      AND s.expires_at > NOW()
  `
  
  return result[0] as User | null
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  
  if (token) {
    await sql`DELETE FROM auth_sessions WHERE token = ${token}`
    cookieStore.delete(SESSION_COOKIE_NAME)
  }
}
