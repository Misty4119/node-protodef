/// <reference types="node" />

import { Transform } from 'stream'

export interface FieldInfoObject {
  type: string
  typeArgs?: unknown
}

export type FieldInfo = string | [type: string, typeArgs?: unknown] | FieldInfoObject

export interface TypeResult<T = unknown> {
  value: T
  size: number
}

export interface ExtendedResults<T = unknown> {
  data: T
  metadata: { size: number }
  buffer: Buffer
  fullBuffer: Buffer
}

export type ReadFn = (buffer: Buffer, cursor: number, fieldInfo: unknown, rootNode: unknown) => TypeResult
export type WriteFn = (value: unknown, buffer: Buffer, offset: number, fieldInfo: unknown, rootNode: unknown) => number
export type SizeOfFn = (value: unknown, fieldInfo: unknown, rootNode: unknown) => number
export type TypeFunc = [read: ReadFn, write: WriteFn, sizeOf: number | SizeOfFn, schema?: unknown]
export type TypeDef = 'native' | TypeFunc | [type: string, typeArgs?: unknown] | FieldInfoObject
export type TypesDef = Record<string, TypeDef>

export interface Protocol {
  types?: TypesDef
  [field: string]: TypeDef | TypesDef | Protocol | undefined
}

export class ProtoDef {
  readonly types: Record<string, TypeFunc | unknown>
  constructor(validation?: boolean)
  addType(name: string, definition: TypeDef, validate?: boolean): void
  addTypes(types: TypesDef): void
  addProtocol(protocol: Protocol, path: string[]): void
  setVariable(key: string, value: unknown): void
  read(buffer: Buffer, cursor: number, fieldInfo: FieldInfo, rootNode: unknown): TypeResult
  write(value: unknown, buffer: Buffer, offset: number, fieldInfo: FieldInfo, rootNode: unknown): number
  sizeOf(value: unknown, fieldInfo: FieldInfo, rootNode: unknown): number
  createPacketBuffer(type: FieldInfo, packet: unknown): Buffer
  parsePacketBuffer(type: FieldInfo, buffer: Buffer, offset?: number): ExtendedResults
}

declare abstract class TransformSerialization extends Transform {
  protected proto: ProtoDef | CompiledProtodef
  protected mainType: string
  protected constructor(proto: ProtoDef | CompiledProtodef, mainType: string)
}

export class Serializer extends TransformSerialization {
  constructor(proto: ProtoDef | CompiledProtodef, mainType: string)
  createPacketBuffer(packet: unknown): Buffer
}

export class Parser extends TransformSerialization {
  constructor(proto: ProtoDef | CompiledProtodef, mainType: string)
  parsePacketBuffer(buffer: Buffer): ExtendedResults
}

export class FullPacketParser extends TransformSerialization {
  noErrorLogging: boolean
  constructor(proto: ProtoDef | CompiledProtodef, mainType: string, noErrorLogging?: boolean)
  parsePacketBuffer(buffer: Buffer): ExtendedResults
  on(event: 'partialReadError', listener: (error: PartialReadError) => void): this
  on(event: string | symbol, listener: (...args: any[]) => void): this
}

type CompilerFunction = (...args: any[]) => any
type CompilerTypeKind = 'native' | 'context' | 'parametrizable'
type CompilerTypeDefinition = [kind: CompilerTypeKind, fn: CompilerFunction]
type CompilerSizeOfDefinition =
  | [kind: 'native', sizeOrFunction: CompilerFunction | number]
  | [kind: 'context' | 'parametrizable', fn: CompilerFunction]
type CompilerTypeDefinitions = Record<string, CompilerTypeDefinition>

export interface CompilerTypes {
  Read: CompilerTypeDefinitions
  Write: CompilerTypeDefinitions
  SizeOf: Record<string, CompilerSizeOfDefinition>
}

declare abstract class ProtodefBaseCompiler {
  primitiveTypes: Record<string, string>
  native: Record<string, CompilerFunction>
  context: Record<string, string>
  types: Record<string, unknown>
  scopeStack: Array<Record<string, string>>
  parameterizableTypes: Record<string, CompilerFunction>
  addNativeType(type: string, fn: CompilerFunction): void
  addContextType(type: string, fn: CompilerFunction): void
  addParametrizableType(type: string, maker: CompilerFunction): void
  addTypes(types: CompilerTypeDefinitions): void
  addProtocol(protocol: Protocol, path: string[]): void
  protected addTypesToCompile(types: TypesDef): void
  protected indent(code: string, indent?: string): string
  protected getField(name: string, noAssign?: boolean): string
  generate(): string
  compile(code: string): Record<string, CompilerFunction>
  protected wrapCode(code: string, args?: string[]): string
  protected compileType(type: unknown): string
}

declare class ProtodefReadCompiler extends ProtodefBaseCompiler {
  private callType(type: unknown, offsetExpr?: string, args?: string[]): string
}

declare class ProtodefWriteCompiler extends ProtodefBaseCompiler {
  private callType(value: string, type: unknown, offsetExpr?: string, args?: string[]): string
  private callTypeSize(value: string, type: unknown): string
}

declare class ProtodefSizeOfCompiler extends ProtodefBaseCompiler {
  private callType(value: string, type: unknown, args?: string[]): string
}

declare class CompiledProtodef {
  read(buffer: Buffer, cursor: number, type: string): TypeResult
  write(value: unknown, buffer: Buffer, cursor: number, type: string): number
  sizeOf(value: unknown, type: string): number
  createPacketBuffer(type: string, packet: unknown): Buffer
  parsePacketBuffer(type: string, buffer: Buffer, offset?: number): ExtendedResults
  setVariable(key: string, value: unknown): void
}

declare class ProtoDefCompilerClass {
  readCompiler: ProtodefReadCompiler
  writeCompiler: ProtodefWriteCompiler
  sizeOfCompiler: ProtodefSizeOfCompiler
  addTypes(types: CompilerTypes): void
  addTypesToCompile(types: TypesDef): void
  addProtocol(protocol: Protocol, path: string[]): void
  addVariable(key: string, value: unknown): void
  compileProtoDefSync(options?: { printCode?: boolean }): CompiledProtodef
}

export const Compiler: {
  ReadCompiler: typeof ProtodefReadCompiler
  WriteCompiler: typeof ProtodefWriteCompiler
  SizeOfCompiler: typeof ProtodefSizeOfCompiler
  ProtoDefCompiler: typeof ProtoDefCompilerClass
  CompiledProtodef: typeof CompiledProtodef
}

export type ProtoDefCompiler = InstanceType<typeof Compiler.ProtoDefCompiler>
export type CompiledProtoDef = InstanceType<typeof Compiler.CompiledProtodef>

declare class PartialReadError extends Error {
  readonly partialReadError: true
  buffer?: Buffer
  constructor(message?: string)
}

export const utils: {
  getField(countField: string, context: Record<string, unknown>): unknown
  getFieldInfo(fieldInfo: FieldInfo): FieldInfoObject
  addErrorField(error: Error & { field?: string }, field: string): never
  getCount(buffer: Buffer, offset: number, options: { count?: number | string; countType?: FieldInfo }, rootNode: unknown): { count: number; size: number }
  sendCount(length: number, buffer: Buffer, offset: number, options: { count?: number | string; countType?: FieldInfo }, rootNode: unknown): number
  calcCount(length: number, options: { count?: number | string; countType?: FieldInfo }, rootNode: unknown): number
  tryCatch<T>(tryFunction: () => T, catchFunction: (error: Error) => never): T
  tryDoc<T>(tryFunction: () => T, field: string): T
  PartialReadError: typeof PartialReadError
}

export const types: TypesDef
