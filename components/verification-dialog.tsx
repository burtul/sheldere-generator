import { useState, useEffect } from "react"
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  Alert,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
} from "@mui/material"
import { DatePicker } from "@mui/x-date-pickers/DatePicker"
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider"
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns"
import { ru } from "date-fns/locale"
import { Delete as DeleteIcon, Close as CloseIcon, Edit as EditIcon } from "@mui/icons-material"
import type { VerificationEntry } from "@/lib/verification-utils"
import { loadEntries, saveEntries, sortEntries, computeNotificationDate } from "@/lib/verification-utils"
import { isValidDate } from "@/lib/utils"
import { scheduleNotification, cancelNotification } from "@/lib/notification-utils"

const formatDate = (d: Date): string => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

const formatDisplay = (date: string): string => {
  return isValidDate(date) ? new Date(date).toLocaleDateString("ru-RU") : date
}

interface VerificationDialogProps {
  open: boolean
  onClose: () => void
}

export default function VerificationDialog({ open, onClose }: VerificationDialogProps) {
  const [entries, setEntries] = useState<VerificationEntry[]>([])
  const [name, setName] = useState("")
  const [date, setDate] = useState<Date | null>(null)
  const [notifyDaysBefore, setNotifyDaysBefore] = useState<string>("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setEntries(sortEntries(loadEntries()))
    }
  }, [open])

  const resetForm = () => {
    setName("")
    setDate(null)
    setNotifyDaysBefore("")
    setEditingId(null)
    setError(null)
  }

  const handleSave = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      setError("Введите название")
      return
    }
    if (!date || !isValidDate(date)) {
      setError("Выберите корректную дату поверки")
      return
    }
    const dateString = formatDate(date)
    if (!isValidDate(dateString)) {
      setError("Некорректный формат даты")
      return
    }

    const notifyDays = notifyDaysBefore.trim() === "" ? 0 : Number(notifyDaysBefore.trim())
    if (!Number.isFinite(notifyDays) || notifyDays < 0) {
      setError("Введите корректное количество дней")
      return
    }

    const at = computeNotificationDate(dateString, notifyDays)

    if (editingId) {
      await cancelNotification(editingId)
      const updated = entries.map((entry) =>
        entry.id === editingId ? { ...entry, name: trimmed, date: dateString, notifyDaysBefore: notifyDays } : entry
      )
      setEntries(sortEntries(updated))
      saveEntries(updated)
      if (isValidDate(at) && at > new Date()) {
        await scheduleNotification("Поверка/проверка", `Напоминание: ${trimmed}`, editingId, at)
      }
    } else {
      const entry: VerificationEntry = { id: String(Date.now()), name: trimmed, date: dateString, notifyDaysBefore: notifyDays }
      const updated = [...entries, entry]
      setEntries(sortEntries(updated))
      saveEntries(updated)
      if (isValidDate(at) && at > new Date()) {
        await scheduleNotification("Поверка/проверка", `Напоминание: ${trimmed}`, entry.id, at)
      }
    }

    resetForm()
  }

  const handleClose = () => {
    resetForm()
    onClose()
  }

  const handleEdit = (id: string) => {
    const entry = entries.find((e) => e.id === id)
    if (!entry) return
    setEditingId(id)
    setName(entry.name)
    setDate(new Date(entry.date))
    setNotifyDaysBefore(String(entry.notifyDaysBefore ?? ""))
    setError(null)
  }

  const handleDelete = async (id: string) => {
    await cancelNotification(id)
    const updated = entries.filter((e) => e.id !== id)
    setEntries(sortEntries(updated))
    saveEntries(updated)
    if (editingId === id) resetForm()
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={ru}>
      <Dialog open={open} onClose={handleClose}>
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          Графики поверки/проверки
          <IconButton onClick={handleClose} sx={{ p: 0.5 }} aria-label="Закрыть">
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3, mt: 2 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField
                label="Название"
                value={name}
                onChange={(e) => setName(e.target.value)}
                fullWidth
                inputProps={{ maxLength: 60 }}
                error={!!error}
                helperText={error}
              />
              <DatePicker
                label="Дата поверки"
                value={date}
                onChange={(newValue: Date | null) => {
                  setDate(newValue)
                  setError(null)
                }}
                slotProps={{ textField: { fullWidth: true } }}
              />
              <TextField
                label="Уведомить за N дней"
                type="number"
                value={notifyDaysBefore}
                onChange={(e) => {
                  setNotifyDaysBefore(e.target.value)
                  setError(null)
                }}
                fullWidth
                inputProps={{ min: 0 }}
              />
              <Button
                onClick={handleSave}
                color="primary"
                variant="contained"
                fullWidth
              >
                {editingId !== null ? "Сохранить" : "Добавить"}
              </Button>
              {editingId !== null && (
                <Button onClick={resetForm} variant="text" size="small" fullWidth>
                  Отмена редактирования
                </Button>
              )}
            </Box>

            <Box sx={{ mt: 1 }}>
              <Typography variant="subtitle1" sx={{ mb: 1 }}>
                Записи ({entries.length})
              </Typography>
              {entries.length > 0 ? (
                <TableContainer component={Paper} sx={{ maxHeight: 400, overflow: "auto", border: 1, borderColor: "divider" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Название</TableCell>
                        <TableCell align="center">Дата поверки</TableCell>
                        <TableCell align="center">Действия</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {entries.map((entry) => (
                        <TableRow key={entry.id} hover>
                          <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                            {entry.name}
                          </TableCell>
                          <TableCell align="center">{formatDisplay(entry.date)}</TableCell>
                          <TableCell align="center">
                            <Box sx={{ display: "flex", gap: 1, justifyContent: "center" }}>
                              <IconButton size="small" onClick={() => handleEdit(entry.id)} aria-label="Редактировать">
                                <EditIcon fontSize="small" />
                              </IconButton>
                              <IconButton size="small" color="error" onClick={() => handleDelete(entry.id)} aria-label="Удалить">
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", py: 2, borderRadius: 1 }}>
                  Записей пока нет
                </Typography>
              )}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} color="secondary">
            Закрыть
          </Button>
        </DialogActions>
      </Dialog>
    </LocalizationProvider>
  )
}
