package com.campus.link.controller;
import java.util.*; import org.springframework.web.bind.annotation.*; import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.dao.DataIntegrityViolationException;
@RestControllerAdvice public class ApiErrors {
 @ExceptionHandler(MethodArgumentNotValidException.class) @ResponseStatus(HttpStatus.BAD_REQUEST)
 public Map<String,Object> invalid(MethodArgumentNotValidException e){var fields=new LinkedHashMap<String,String>();e.getBindingResult().getFieldErrors().forEach(f->fields.putIfAbsent(f.getField(),f.getDefaultMessage()));return Map.of("error","입력 내용을 확인해주세요.","fields",fields);}
 @ExceptionHandler(FieldError.class) public ResponseEntity<?> field(FieldError e){return ResponseEntity.status(e.status).body(Map.of("error",e.getMessage(),"fields",Map.of(e.field,e.getMessage())));}
 @ExceptionHandler(DataIntegrityViolationException.class) @ResponseStatus(HttpStatus.CONFLICT) public Map<String,String> duplicate(){return Map.of("error","이미 등록된 정보입니다.");}
 public static class FieldError extends RuntimeException {public final String field; public final int status; public FieldError(String f,String m){this(f,m,400);}public FieldError(String f,String m,int s){super(m);field=f;status=s;}}
}
