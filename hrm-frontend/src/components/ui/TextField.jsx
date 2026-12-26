import React, { memo, useEffect, useState, useRef, useMemo } from "react";
import MuiTextField from "@mui/material/TextField";
import FormControl from "@mui/material/FormControl";
import InputAdornment from "@mui/material/InputAdornment";
import { FastField, getIn } from "formik";

/**
 * TextField - Modernized MUI v5 TextField with Formik integration.
 * Standards: FastField + shouldComponentUpdate + useRef (timer) + useMemo (props).
 */

const TextField = React.forwardRef((props, ref) => {
  return (
    <FastField
      {...props}
      name={props.name}
      shouldUpdate={shouldComponentUpdate}
    >
      {({ field, meta, form }) => (
        <MyTextField 
          {...props} 
          field={field} 
          meta={meta} 
          form={form}
          ref={ref} 
        />
      )}
    </FastField>
  );
});

const shouldComponentUpdate = (nextProps, currentProps) => {
  return (
    nextProps.name !== currentProps.name ||
    nextProps.value !== currentProps.value ||
    nextProps.onChange !== currentProps.onChange ||
    nextProps.label !== currentProps.label ||
    nextProps.required !== currentProps.required ||
    nextProps.requiredLabel !== currentProps.requiredLabel ||
    nextProps.disabled !== currentProps.disabled ||
    nextProps.rows !== currentProps.rows ||
    nextProps.readOnly !== currentProps.readOnly ||
    nextProps.type !== currentProps.type ||
    nextProps.endAdornment !== currentProps.endAdornment ||
    nextProps.formik.isSubmitting !== currentProps.formik.isSubmitting ||
    Object.keys(nextProps).length !== Object.keys(currentProps).length ||
    getIn(nextProps.formik.values, currentProps.name) !==
    getIn(currentProps.formik.values, currentProps.name) ||
    getIn(nextProps.formik.errors, currentProps.name) !==
    getIn(currentProps.formik.errors, currentProps.name) ||
    getIn(nextProps.formik.touched, currentProps.name) !==
    getIn(currentProps.formik.touched, currentProps.name)
  );
};

const MyTextField = React.forwardRef(({
  label,
  name,
  variant = "outlined",
  size = "small",
  type = "text",
  endAdornment: endAdornmentProp,
  validate,
  isTextArea,
  multiline,
  timeOut = 500,
  rows,
  required = false,
  oldStyle = false,
  readOnly = false,
  field,
  meta,
  form,
  notDelay = false,
  onChange: onChangeProp,
  value: valueProp,
  InputProps: InputPropsProp,
  InputLabelProps: InputLabelPropsProp,
  sx: sxProp,
  helperText: helperTextProp,
  className: classNameProp,
  ...otherProps
}, ref) => {

  const [internalValue, setInternalValue] = useState(field.value ?? "");
  const timerRef = useRef(null);

  // Sync internal state with Formik field value
  useEffect(() => {
    if (field.value !== undefined) {
      setInternalValue(field.value ?? "");
    }
  }, [field.value]);

  // Sync internal state with external value prop if provided
  useEffect(() => {
    if (valueProp !== undefined) {
      setInternalValue(valueProp ?? "");
    }
  }, [valueProp]);

  const pendingEventRef = useRef(null);

  const emitChange = (e) => {
    if (onChangeProp) {
      onChangeProp(e);
    } else {
      field.onChange(e);
    }
  };

  // Đẩy ngay giá trị đang chờ vào Formik. Nếu không, bấm "Lưu" trong vòng timeOut ms
  // sau khi gõ sẽ lưu thiếu ký tự cuối (ví dụ gõ "Test@1234" nhưng lưu "Test@12").
  const flushPendingChange = () => {
    if (!timerRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    const pending = pendingEventRef.current;
    pendingEventRef.current = null;
    if (pending) emitChange(pending);
  };

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const handleChange = (e) => {
    if (readOnly) return;
    const val = e.target.value;
    setInternalValue(val);

    if (notDelay) {
      emitChange(e);
    } else {
      if (timerRef.current) clearTimeout(timerRef.current);
      pendingEventRef.current = e;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        pendingEventRef.current = null;
        emitChange(e);
      }, timeOut);
    }
  };

  const handleBlur = (e) => {
    flushPendingChange();
    if (field.onBlur) field.onBlur(e);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') flushPendingChange();
    if (otherProps.onKeyDown) otherProps.onKeyDown(e);
  };

  const isError = !!(meta && meta.touched && meta.error);
  const helperText = isError ? meta.error : (helperTextProp || "");

  // Rule 05: useMemo for object props
  const inputPropsMemo = useMemo(() => ({
    ...InputPropsProp,
    readOnly: readOnly,
    endAdornment: endAdornmentProp ? (
      <InputAdornment position="end">
        {endAdornmentProp}
      </InputAdornment>
    ) : InputPropsProp?.endAdornment,
  }), [InputPropsProp, readOnly, endAdornmentProp]);

  const inputLabelPropsMemo = useMemo(() => ({
    htmlFor: name,
    shrink: true,
    ...InputLabelPropsProp,
  }), [name, InputLabelPropsProp]);

  const sxMemo = useMemo(() => ({
    '& .MuiInputBase-root': {
      backgroundColor: (theme) => readOnly 
        ? (theme.palette.mode === 'light' ? '#f5f5f5 !important' : 'rgba(255, 255, 255, 0.05) !important') 
        : 'inherit',
      transition: 'all 0.2s ease-in-out',
      '&.Mui-disabled': {
        color: (theme) => theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.87) !important' : 'rgba(255, 255, 255, 0.38) !important',
        WebkitTextFillColor: (theme) => theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.87) !important' : 'rgba(255, 255, 255, 0.38) !important',
        '& .MuiInputBase-input': {
          color: (theme) => theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.87) !important' : 'rgba(255, 255, 255, 0.38) !important',
          WebkitTextFillColor: (theme) => theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.87) !important' : 'rgba(255, 255, 255, 0.38) !important',
        }
      },
      '&.Mui-error .MuiOutlinedInput-notchedOutline': {
        borderColor: '#d1d5db !important',
      },
      '&.Mui-error:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: '#9ca3af !important',
      },
      '&.Mui-error.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: (theme) => theme.palette.primary.main + ' !important',
      },
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: (theme) => theme.palette.mode === 'light' ? '#d1d5db' : 'rgba(255, 255, 255, 0.15)',
        transition: 'border-color 0.2s shadow 0.2s',
      },
      '&:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: (theme) => theme.palette.mode === 'light' ? '#9ca3af' : 'rgba(255, 255, 255, 0.3)',
      },
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: (theme) => theme.palette.primary.main,
      },
      ...(multiline || isTextArea ? {
        height: 'unset !important',
        padding: '10px !important'
      } : {}),
      '&:hover': {
        backgroundColor: (theme) => readOnly 
          ? (theme.palette.mode === 'light' ? '#f5f5f5 !important' : 'rgba(255, 255, 255, 0.05) !important') 
          : (theme.palette.mode === 'light' ? '#ffffff' : 'inherit'),
      },
      '&.Mui-focused': {
        backgroundColor: (theme) => theme.palette.mode === 'light' ? '#ffffff' : 'rgba(255, 255, 255, 0.02)',
        boxShadow: (theme) => theme.palette.mode === 'light'
          ? '0 0 0 2px rgba(25, 118, 210, 0.1)'
          : `0 0 0 2px ${theme.palette.primary.main}26`,
      }
    },
    '& .MuiFormHelperText-root': {
      marginLeft: "0 !important",
      marginRight: "0 !important",
    },
    ...sxProp,
  }), [readOnly, multiline, isTextArea, sxProp]);

  const classNameMemo = useMemo(() => (
    `${oldStyle ? '' : 'input-container'} ${readOnly ? 'read-only' : ''} ${classNameProp || ''}`
  ), [oldStyle, readOnly, classNameProp]);

  return (
    <div className="w-full mb-4">
      {label && (
        <label 
          htmlFor={name} 
          className={`block text-sm font-semibold mb-1.5 text-muted-foreground ${oldStyle ? 'text-xs' : ''}`}
        >
          {label} {(validate || required) && <span style={{ color: 'red' }} className="font-bold ml-1">*</span>}
        </label>
      )}

      <FormControl fullWidth>
        <MuiTextField
          {...otherProps}
          {...field}
          id={name}
          ref={ref}
          fullWidth
          value={internalValue}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          variant={variant}
          size={size}
          type={type}
          rows={rows}
          multiline={multiline || isTextArea}
          error={isError}
          helperText={helperText}
          className={classNameMemo}
          InputProps={inputPropsMemo}
          InputLabelProps={inputLabelPropsMemo}
          sx={sxMemo}
        />
      </FormControl>
    </div>
  );
});

export default memo(TextField);
