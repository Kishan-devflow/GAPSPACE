import { supabase } from '../lib/supabase'

export type RoomStatus = 'free' | 'soon' | 'occupied'

export type Room = {
  id: string
  roomNumber: string
  building: string
  floor: number
  capacity: number
  description: string
  hasSockets: boolean
  hasFan: boolean
  hasAc: boolean
  hasWhiteboard: boolean
  isBlocked: boolean
  qrToken: string
  status: RoomStatus
  freeUntil?: string
  nextClass?: string
  nextClassTime?: string
  freeMinutes: number
}

export type RoomInput = Omit<Room, 'id' | 'qrToken' | 'status' | 'freeUntil' | 'nextClass' | 'nextClassTime' | 'freeMinutes' | 'isBlocked'>

type RoomRow = {
  id: string
  room_number: string
  building: string
  floor: number
  capacity: number
  description: string | null
  has_sockets: boolean
  has_fan: boolean
  has_ac: boolean
  has_whiteboard: boolean
  qr_token: string
  is_blocked: boolean
}

type CheckinRow = { room_id: string }
type TimetableRow = { room_id: string; subject: string; day_of_week: number; start_time: string; end_time: string }

export class RoomServiceError extends Error {
  readonly code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'RoomServiceError'
    this.code = code
  }
}

async function assertAdmin() {
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!user) throw new RoomServiceError('You do not have administrator permissions.', 'not_admin')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profileError) throw profileError
  if (profile?.role !== 'admin') {
    throw new RoomServiceError('You do not have administrator permissions.', 'not_admin')
  }
}

function normalize(value: string) {
  return value.trim().toLowerCase()
}

async function assertRoomNumberAvailable(roomNumber: string, building: string, exceptId?: string) {
  const { data, error } = await supabase.from('rooms').select('id, room_number, building')
  if (error) throw error
  const duplicate = (data || []).some((room) =>
    room.id !== exceptId &&
    normalize(room.room_number) === normalize(roomNumber) &&
    normalize(room.building) === normalize(building)
  )
  if (duplicate) {
    throw new RoomServiceError('A room with this number already exists in this building.', 'duplicate')
  }
}

function localTimeLabel(minutes: number) {
  const time = new Date()
  time.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

export async function listRooms(): Promise<Room[]> {
  const [roomsResult, checkinsResult, timetableResult] = await Promise.all([
    supabase.from('rooms').select('id, room_number, building, floor, capacity, description, has_sockets, has_fan, has_ac, has_whiteboard, qr_token, is_blocked'),
    supabase.rpc('get_active_room_ids'),
    supabase.from('timetables').select('room_id, subject, day_of_week, start_time, end_time').eq('day_of_week', new Date().getDay()),
  ])
  if (roomsResult.error) throw roomsResult.error
  if (checkinsResult.error) throw checkinsResult.error
  if (timetableResult.error) throw timetableResult.error

  const activeRoomIds = new Set(((checkinsResult.data || []) as CheckinRow[]).map((checkin) => checkin.room_id))
  const schedules = (timetableResult.data || []) as TimetableRow[]
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  return (roomsResult.data as RoomRow[]).map((row) => {
    const roomSchedules = schedules.filter((schedule) => schedule.room_id === row.id)
    const currentClass = roomSchedules.find((schedule) => {
      const start = timeToMinutes(schedule.start_time)
      const end = timeToMinutes(schedule.end_time)
      return nowMinutes >= start && nowMinutes < end
    })
    const nextClass = roomSchedules
      .filter((schedule) => timeToMinutes(schedule.start_time) > nowMinutes)
      .sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time))[0]

    const blocked = row.is_blocked || activeRoomIds.has(row.id) || Boolean(currentClass)
    const minutesUntilClass = nextClass ? timeToMinutes(nextClass.start_time) - nowMinutes : 0
    const status: RoomStatus = blocked ? 'occupied' : nextClass && minutesUntilClass <= 30 ? 'soon' : 'free'

    return {
      id: row.id,
      roomNumber: row.room_number,
      building: row.building,
      floor: row.floor,
      capacity: row.capacity,
      description: row.description || '',
      hasSockets: row.has_sockets,
      hasFan: row.has_fan,
      hasAc: row.has_ac,
      hasWhiteboard: row.has_whiteboard,
      isBlocked: row.is_blocked,
      qrToken: row.qr_token,
      status,
      freeUntil: nextClass ? localTimeLabel(timeToMinutes(nextClass.start_time)) : undefined,
      nextClass: currentClass?.subject || nextClass?.subject,
      nextClassTime: currentClass ? 'Now' : nextClass ? localTimeLabel(timeToMinutes(nextClass.start_time)) : undefined,
      freeMinutes: status === 'occupied' ? 0 : minutesUntilClass,
    }
  })
}

function mapInsertedRoom(row: RoomRow): Room {
  return {
    id: row.id,
    roomNumber: row.room_number,
    building: row.building,
    floor: row.floor,
    capacity: row.capacity,
    description: row.description || '',
    hasSockets: row.has_sockets,
    hasFan: row.has_fan,
    hasAc: row.has_ac,
    hasWhiteboard: row.has_whiteboard,
    isBlocked: row.is_blocked,
    qrToken: row.qr_token,
    status: row.is_blocked ? 'occupied' : 'free',
    freeMinutes: 0,
  }
}

function toDatabaseRow(input: RoomInput) {
  return {
    room_number: input.roomNumber.trim(),
    building: input.building.trim(),
    floor: input.floor,
    capacity: input.capacity,
    description: input.description.trim() || null,
    has_sockets: input.hasSockets,
    has_fan: input.hasFan,
    has_ac: input.hasAc,
    has_whiteboard: input.hasWhiteboard,
    qr_token: `GAP-${crypto.randomUUID()}`,
  }
}

export async function createRoom(input: RoomInput): Promise<Room> {
  await assertAdmin()
  await assertRoomNumberAvailable(input.roomNumber, input.building)
  const { data, error } = await supabase
    .from('rooms')
    .insert(toDatabaseRow(input))
    .select('id, room_number, building, floor, capacity, description, has_sockets, has_fan, has_ac, has_whiteboard, qr_token, is_blocked')
    .single()
  if (error) {
    if (error.code === '23505') {
      throw new RoomServiceError('A room with this number already exists in this building.', 'duplicate')
    }
    if (error.code === '42501') {
      throw new RoomServiceError('You do not have administrator permissions.', 'not_admin')
    }
    throw error
  }
  return mapInsertedRoom(data as RoomRow)
}

export async function updateRoom(id: string, input: RoomInput): Promise<Room> {
  await assertAdmin()
  await assertRoomNumberAvailable(input.roomNumber, input.building, id)
  const { data: currentRoom, error: currentRoomError } = await supabase
    .from('rooms')
    .select('qr_token')
    .eq('id', id)
    .single()
  if (currentRoomError) throw currentRoomError
  const { data, error } = await supabase
    .from('rooms')
    .update({ ...toDatabaseRow(input), qr_token: currentRoom.qr_token })
    .eq('id', id)
    .select('id, room_number, building, floor, capacity, description, has_sockets, has_fan, has_ac, has_whiteboard, qr_token, is_blocked')
    .single()
  if (error) {
    if (error.code === '23505') {
      throw new RoomServiceError('A room with this number already exists in this building.', 'duplicate')
    }
    if (error.code === '42501') {
      throw new RoomServiceError('You do not have administrator permissions.', 'not_admin')
    }
    throw error
  }
  return mapInsertedRoom(data as RoomRow)
}

export async function deleteRoom(id: string) {
  await assertAdmin()
  const { error } = await supabase.from('rooms').delete().eq('id', id)
  if (error) {
    if (error.code === '42501') {
      throw new RoomServiceError('You do not have administrator permissions.', 'not_admin')
    }
    throw error
  }
}
