import React, { useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  IconButton, InputAdornment, Stack, CircularProgress
} from '@mui/material'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { toast } from 'sonner'
import { changePassword } from '@/services/AuthService'

const EMPTY = { oldPassword: '', newPassword: '', confirmPassword: '' }

const validate = (values) => {
  const errors = {}
  if (!values.oldPassword) errors.oldPassword = 'Vui lòng nhập mật khẩu cũ'
  if (!values.newPassword) errors.newPassword = 'Vui lòng nhập mật khẩu mới'
  else if (values.newPassword.length < 6) errors.newPassword = 'Mật khẩu mới phải có ít nhất 6 ký tự'
  else if (values.newPassword === values.oldPassword) errors.newPassword = 'Mật khẩu mới phải khác mật khẩu cũ'
  if (!values.confirmPassword) errors.confirmPassword = 'Vui lòng nhập lại mật khẩu mới'
  else if (values.confirmPassword !== values.newPassword) errors.confirmPassword = 'Xác nhận mật khẩu không khớp'
  return errors
}

const PasswordField = ({ label, name, value, error, show, onToggle, onChange, autoFocus }) => (
  <TextField
    label={label}
    name={name}
    type={show ? 'text' : 'password'}
    value={value}
    onChange={onChange}
    error={!!error}
    helperText={error || ' '}
    autoFocus={autoFocus}
    autoComplete={name === 'oldPassword' ? 'current-password' : 'new-password'}
    fullWidth
    size="small"
    required
    InputProps={{
      endAdornment: (
        <InputAdornment position="end">
          <IconButton size="small" onClick={onToggle} edge="end" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
            {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
          </IconButton>
        </InputAdornment>
      )
    }}
  />
)

const ChangePasswordDialog = ({ open, onClose }) => {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [show, setShow] = useState({})
  const [saving, setSaving] = useState(false)

  const reset = () => { setValues(EMPTY); setErrors({}); setShow({}) }
  const handleClose = () => { if (saving) return; reset(); onClose() }
  const handleChange = (e) => {
    const next = { ...values, [e.target.name]: e.target.value }
    setValues(next)
    if (Object.keys(errors).length) setErrors(validate(next))
  }
  const toggle = (name) => () => setShow(s => ({ ...s, [name]: !s[name] }))

  const handleSubmit = async (e) => {
    e?.preventDefault()
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      await changePassword(values)
      toast.success('Đổi mật khẩu thành công')
      reset()
      onClose()
    } catch (error) {
      const message = error?.response?.data?.message || 'Đổi mật khẩu thất bại'
      toast.error(message.replace(/^Lỗi dữ liệu:\s*/, ''))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs" container={document.getElementById('root')}>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle sx={{ fontWeight: 700 }}>Đổi mật khẩu</DialogTitle>
        <DialogContent>
          <Stack spacing={1} sx={{ pt: 1 }}>
            <PasswordField label="Mật khẩu cũ" name="oldPassword" value={values.oldPassword} error={errors.oldPassword}
              show={show.oldPassword} onToggle={toggle('oldPassword')} onChange={handleChange} autoFocus />
            <PasswordField label="Mật khẩu mới" name="newPassword" value={values.newPassword} error={errors.newPassword}
              show={show.newPassword} onToggle={toggle('newPassword')} onChange={handleChange} />
            <PasswordField label="Xác nhận mật khẩu mới" name="confirmPassword" value={values.confirmPassword} error={errors.confirmPassword}
              show={show.confirmPassword} onToggle={toggle('confirmPassword')} onChange={handleChange} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleClose} disabled={saving}>Hủy</Button>
          <Button type="submit" variant="contained" disabled={saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}>
            Lưu
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ChangePasswordDialog
