import { useEffect, useRef } from 'react'
import * as THREE from 'three'

export type DemoExercise = 'pushup' | 'squat' | 'curl' | 'pulldown' | 'bench' | 'kettlebell'
export type TrainingEnvironment = 'gym' | 'home' | 'nature'
export type CoachAvatar = 'kai' | 'hana' | 'ren'

type StudioTheme = {
  label: string
  subtitle: string
  shell: string
  suit: string
  muscleActive: string
  joint: string
  equipmentAccent: string
  stageBg: string
  floorColor: string
}

const STUDIO_THEMES: Record<CoachAvatar, StudioTheme> = {
  kai: {
    label: 'CLINICAL EMERALD LAB',
    subtitle: 'ANATOMICAL BIOMECHANICS',
    shell: '#2c3639',
    suit: '#1d2427',
    muscleActive: '#2d9d78',
    joint: '#74c69d',
    equipmentAccent: '#2d6a4f',
    stageBg: '#161f1c',
    floorColor: '#1f2b27',
  },
  hana: {
    label: 'MINERAL DAYLIGHT RIG',
    subtitle: 'CALM POSTURE STUDIO',
    shell: '#52606d',
    suit: '#334155',
    muscleActive: '#0f766e',
    joint: '#38b2ac',
    equipmentAccent: '#1b4332',
    stageBg: '#e5ebe6',
    floorColor: '#cfd9d2',
  },
  ren: {
    label: 'NOCTURNE KINESIOLOGY',
    subtitle: 'HIGH-CONTRAST MESH',
    shell: '#334155',
    suit: '#0f172a',
    muscleActive: '#14b8a6',
    joint: '#5eead4',
    equipmentAccent: '#0d9488',
    stageBg: '#0f172a',
    floorColor: '#1e293b',
  },
}

const ACTIVE_MUSCLES: Record<DemoExercise, { chest: boolean; arms: boolean; legs: boolean; forearms: boolean }> = {
  pushup: { chest: true, arms: true, legs: false, forearms: false },
  bench: { chest: true, arms: true, legs: false, forearms: false },
  squat: { chest: false, arms: false, legs: true, forearms: false },
  kettlebell: { chest: false, arms: false, legs: true, forearms: false },
  curl: { chest: false, arms: true, legs: false, forearms: true },
  pulldown: { chest: true, arms: true, legs: false, forearms: true },
}

export default function Trainer3D({
  exercise,
  avatar = 'kai',
  playing,
  phase,
  environment,
  heightCm,
  weightKg,
}: {
  exercise: DemoExercise
  avatar?: CoachAvatar
  playing: boolean
  phase: number
  environment: TrainingEnvironment
  heightCm?: number | null
  weightKg?: number | null
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef({ exercise, avatar, playing, phase, environment, heightCm, weightKg })
  const initialSceneRef = useRef({ exercise, avatar, environment })

  useEffect(() => {
    stateRef.current = { exercise, avatar, playing, phase, environment, heightCm, weightKg }
  }, [exercise, avatar, playing, phase, environment, heightCm, weightKg])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(STUDIO_THEMES.kai.stageBg)
    scene.fog = new THREE.Fog(STUDIO_THEMES.kai.stageBg, 10, 24)

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
    camera.position.set(4.1, 3.0, 7.2)
    camera.lookAt(0, 1.25, 0)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    host.appendChild(renderer.domElement)

    // Studio key + soft ambient illumination
    scene.add(new THREE.HemisphereLight('#f1f5f9', '#1e293b', 1.65))
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.4)
    keyLight.position.set(3.5, 7.8, 5.4)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    scene.add(keyLight)

    const fillRim = new THREE.PointLight('#5eead4', 12, 12)
    fillRim.position.set(-3.2, 3.6, -2.4)
    scene.add(fillRim)

    const warmRim = new THREE.PointLight('#cbd5e1', 10, 12)
    warmRim.position.set(3.2, 2.5, -2.5)
    scene.add(warmRim)

    // Stage floor & subtle telemetry ring
    const floorMat = new THREE.MeshStandardMaterial({ color: '#1f2b27', roughness: 0.55, metalness: 0.15 })
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.14, 64), floorMat)
    floor.position.y = -0.08
    floor.receiveShadow = true
    scene.add(floor)

    const grid = new THREE.GridHelper(7.4, 20, '#52b788', '#334155')
    grid.position.y = 0.004
    ;(grid.material as THREE.Material).transparent = true
    ;(grid.material as THREE.Material).opacity = 0.28
    scene.add(grid)

    const haloMat = new THREE.MeshBasicMaterial({ color: '#52b788', transparent: true, opacity: 0.45 })
    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.012, 8, 96), haloMat)
    halo.rotation.x = Math.PI / 2
    halo.position.y = 0.02
    scene.add(halo)

    // Materials for sleek athletic silhouette & muscle-activation highlights
    const matShell = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.shell, roughness: 0.4, metalness: 0.28 })
    const matSuit = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.suit, roughness: 0.5, metalness: 0.2 })
    const matJoint = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.joint, roughness: 0.28, metalness: 0.45, emissive: '#1b4332', emissiveIntensity: 0.25 })
    const matMuscleChest = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.shell, roughness: 0.36, metalness: 0.24, emissive: STUDIO_THEMES.kai.muscleActive, emissiveIntensity: 0.1 })
    const matMuscleArms = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.shell, roughness: 0.36, metalness: 0.24, emissive: STUDIO_THEMES.kai.muscleActive, emissiveIntensity: 0.1 })
    const matMuscleFore = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.shell, roughness: 0.4, metalness: 0.24, emissive: STUDIO_THEMES.kai.muscleActive, emissiveIntensity: 0.05 })
    const matMuscleLegs = new THREE.MeshStandardMaterial({ color: STUDIO_THEMES.kai.suit, roughness: 0.4, metalness: 0.22, emissive: STUDIO_THEMES.kai.muscleActive, emissiveIntensity: 0.1 })
    const matWire = new THREE.MeshBasicMaterial({ color: '#74c69d', wireframe: true, transparent: true, opacity: 0.14 })

    const matSteel = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.22 })
    const matDarkSteel = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.55, roughness: 0.35 })
    const matRackAccent = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.4, metalness: 0.2 })
    const matPlateSlate = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.3 })
    const matPlateSage = new THREE.MeshStandardMaterial({ color: '#2d9d78', roughness: 0.38, metalness: 0.22 })
    const matPlateAmber = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.38, metalness: 0.25 })

    function addPart(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, castShadow = true) {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.castShadow = castShadow
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }

    // Clinical Mannequin Rig
    const coach = new THREE.Group()
    scene.add(coach)

    const torsoGroup = new THREE.Group()
    coach.add(torsoGroup)

    // Anatomically tapered torso + chest pectoral panel + spine telemetry core + pelvis block
    const upperTorso = addPart(torsoGroup, new THREE.CylinderGeometry(0.21, 0.16, 0.38, 20), matShell)
    upperTorso.scale.set(1.12, 1, 0.68)
    upperTorso.position.set(0, 0.06, 0)

    const ribWire = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.166, 0.39, 14), matWire)
    ribWire.scale.set(1.14, 1, 0.7)
    ribWire.position.set(0, 0.06, 0)
    torsoGroup.add(ribWire)

    const chestPlate = addPart(torsoGroup, new THREE.BoxGeometry(0.32, 0.14, 0.16), matMuscleChest, false)
    chestPlate.position.set(0, 0.11, 0.04)

    const abdomen = addPart(torsoGroup, new THREE.CylinderGeometry(0.155, 0.165, 0.2, 18), matSuit)
    abdomen.scale.set(1.05, 1, 0.68)
    abdomen.position.set(0, -0.2, 0)

    const spineMarker = addPart(torsoGroup, new THREE.BoxGeometry(0.045, 0.36, 0.04), matJoint, false)
    spineMarker.position.set(0, 0.02, -0.12)

    // Minimal sculptural anatomical head with sleek orientation visor (no cartoon face/eyes)
    const headGroup = new THREE.Group()
    coach.add(headGroup)
    const cranium = addPart(headGroup, new THREE.CapsuleGeometry(0.11, 0.1, 8, 20), matShell)
    cranium.scale.set(0.95, 1.05, 1.05)
    const neck = addPart(headGroup, new THREE.CylinderGeometry(0.055, 0.068, 0.12, 14), matSuit, false)
    neck.position.set(0, -0.16, 0)
    const visorBand = addPart(headGroup, new THREE.CylinderGeometry(0.113, 0.113, 0.038, 22, 1, false, -0.95, 1.9), matJoint, false)
    visorBand.position.set(0, 0.02, 0.01)

    // Calibrated Joint Spheres + Collars
    const joints = new Map<string, THREE.Group>()
    for (const name of ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'hipL', 'hipR', 'kneeL', 'kneeR']) {
      const g = new THREE.Group()
      const radius = name.startsWith('hand') ? 0.046 : name.startsWith('shoulder') || name.startsWith('hip') ? 0.068 : 0.054
      addPart(g, new THREE.SphereGeometry(radius, 18, 14), name.startsWith('hand') ? matSuit : matJoint)
      if (!name.startsWith('hand')) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.012, 0.008, 8, 24), matSteel)
        ring.rotation.x = Math.PI / 2
        g.add(ring)
      }
      coach.add(g)
      joints.set(name, g)
    }

    const footL = addPart(coach, new THREE.BoxGeometry(0.1, 0.065, 0.22), matSuit)
    const footR = addPart(coach, new THREE.BoxGeometry(0.1, 0.065, 0.22), matSuit)

    // Sculpted Tapered Limb Segments
    const limbs = new Map<string, THREE.Mesh>()
    for (const name of ['upperL', 'upperR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR']) {
      const mat = name.startsWith('upper')
        ? matMuscleArms
        : name.startsWith('fore')
          ? matMuscleFore
          : name.startsWith('thigh')
            ? matMuscleLegs
            : matSuit
      const rTop = name.startsWith('thigh') ? 0.082 : name.startsWith('shin') ? 0.058 : name.startsWith('upper') ? 0.06 : 0.046
      const rBot = name.startsWith('thigh') ? 0.058 : name.startsWith('shin') ? 0.04 : name.startsWith('upper') ? 0.046 : 0.036
      const mesh = addPart(coach, new THREE.CylinderGeometry(rTop, rBot, 1, 16), mat)
      limbs.set(name, mesh)
    }

    function updateMuscleHighlight(ex: DemoExercise, themeId: CoachAvatar, nowMs: number) {
      const theme = STUDIO_THEMES[themeId]
      const mask = ACTIVE_MUSCLES[ex]
      const pulse = 0.28 + 0.22 * (0.5 + 0.5 * Math.sin(nowMs * 0.004))

      matMuscleChest.color.set(mask.chest ? theme.muscleActive : theme.shell)
      matMuscleChest.emissive.set(theme.muscleActive)
      matMuscleChest.emissiveIntensity = mask.chest ? pulse : 0.04

      matMuscleArms.color.set(mask.arms ? theme.muscleActive : theme.shell)
      matMuscleArms.emissive.set(theme.muscleActive)
      matMuscleArms.emissiveIntensity = mask.arms ? pulse : 0.04

      matMuscleFore.color.set(mask.forearms ? theme.muscleActive : theme.shell)
      matMuscleFore.emissive.set(theme.muscleActive)
      matMuscleFore.emissiveIntensity = mask.forearms ? pulse * 0.85 : 0.03

      matMuscleLegs.color.set(mask.legs ? theme.muscleActive : theme.suit)
      matMuscleLegs.emissive.set(theme.muscleActive)
      matMuscleLegs.emissiveIntensity = mask.legs ? pulse : 0.04
    }

    function applyTheme(id: CoachAvatar, env: TrainingEnvironment) {
      const theme = STUDIO_THEMES[id]
      matShell.color.set(theme.shell)
      matSuit.color.set(theme.suit)
      matJoint.color.set(theme.joint)
      matJoint.emissive.set(theme.muscleActive)
      matRackAccent.color.set(theme.equipmentAccent)
      matWire.color.set(theme.joint)
      haloMat.color.set(theme.joint)

      if (env === 'gym') {
        scene.background = new THREE.Color(theme.stageBg)
        scene.fog = new THREE.Fog(theme.stageBg, 10, 24)
        floorMat.color.set(theme.floorColor)
      }
    }

    // Dynamic props & static gym/home equipment
    const dynamicProps = new THREE.Group()
    scene.add(dynamicProps)
    const equipment = new THREE.Group()
    scene.add(equipment)

    let cableLeft: THREE.Mesh | null = null
    let cableRight: THREE.Mesh | null = null
    let pulldownBar: THREE.Mesh | null = null
    let weightStackGroup: THREE.Group | null = null
    let barbellGroup: THREE.Group | null = null
    let dumbbellL: THREE.Group | null = null
    let dumbbellR: THREE.Group | null = null
    let kettlebellGroup: THREE.Group | null = null

    function makeDumbbell(): THREE.Group {
      const g = new THREE.Group()
      const handle = addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.28, 12), matSteel, false)
      handle.rotation.z = Math.PI / 2
      ;[-0.12, 0.12].forEach((x) => {
        const plate = addPart(g, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8), matDarkSteel)
        plate.rotation.z = Math.PI / 2
        plate.position.x = x
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.01, 6, 16), matPlateSage)
        ring.rotation.y = Math.PI / 2
        ring.position.x = x + (x < 0 ? -0.032 : 0.032)
        g.add(ring)
      })
      return g
    }

    function makeBarbell(width = 1.9, primaryPlate = matPlateSlate): THREE.Group {
      const g = new THREE.Group()
      const bar = addPart(g, new THREE.CylinderGeometry(0.028, 0.028, width, 16), matSteel)
      bar.rotation.z = Math.PI / 2
      ;[-1, 1].forEach((side) => {
        const p1 = addPart(g, new THREE.CylinderGeometry(0.21, 0.21, 0.065, 28), primaryPlate)
        p1.rotation.z = Math.PI / 2
        p1.position.x = side * (width * 0.42)
        const p2 = addPart(g, new THREE.CylinderGeometry(0.15, 0.15, 0.055, 28), matPlateSage)
        p2.rotation.z = Math.PI / 2
        p2.position.x = side * (width * 0.42 + side * 0.07)
        const collar = addPart(g, new THREE.CylinderGeometry(0.045, 0.045, 0.045, 16), matPlateAmber, false)
        collar.rotation.z = Math.PI / 2
        collar.position.x = side * (width * 0.42 + side * 0.125)
      })
      return g
    }

    function addPlateTree(x: number, z: number) {
      const tree = new THREE.Group()
      tree.position.set(x, 0, z)
      addPart(tree, new THREE.CylinderGeometry(0.22, 0.26, 0.07, 18), matDarkSteel)
      const post = addPart(tree, new THREE.CylinderGeometry(0.036, 0.036, 1.1, 12), matSteel)
      post.position.y = 0.56
      ;[0.35, 0.72].forEach((py, idx) => {
        const peg = addPart(tree, new THREE.CylinderGeometry(0.022, 0.022, 0.44, 10), matSteel, false)
        peg.rotation.z = Math.PI / 2
        peg.position.y = py
        const p = addPart(tree, new THREE.CylinderGeometry(idx === 0 ? 0.19 : 0.13, idx === 0 ? 0.19 : 0.13, 0.055, 24), idx === 0 ? matPlateSlate : matPlateSage)
        p.rotation.z = Math.PI / 2
        p.position.set(-0.13, py, 0)
        const p2 = addPart(tree, new THREE.CylinderGeometry(idx === 0 ? 0.19 : 0.13, idx === 0 ? 0.19 : 0.13, 0.055, 24), idx === 0 ? matPlateSlate : matPlateAmber)
        p2.rotation.z = Math.PI / 2
        p2.position.set(0.13, py, 0)
      })
      equipment.add(tree)
    }

    function rebuildEquipment(type: DemoExercise) {
      equipment.clear()
      dynamicProps.clear()
      cableLeft = null
      cableRight = null
      pulldownBar = null
      weightStackGroup = null
      barbellGroup = null
      dumbbellL = null
      dumbbellR = null
      kettlebellGroup = null

      const addBox = (mat: THREE.Material, size: [number, number, number], pos: [number, number, number]) => {
        const m = addPart(equipment, new THREE.BoxGeometry(...size), mat)
        m.position.set(...pos)
        return m
      }
      const addCyl = (mat: THREE.Material, a: [number, number, number], b: [number, number, number], r = 0.042) => {
        const va = new THREE.Vector3(...a)
        const vb = new THREE.Vector3(...b)
        const d = vb.clone().sub(va)
        const m = addPart(equipment, new THREE.CylinderGeometry(r, r, d.length(), 14), mat)
        m.position.copy(va).add(vb).multiplyScalar(0.5)
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
        return m
      }

      if (type === 'pushup') {
        addBox(matDarkSteel, [2.1, 0.04, 0.94], [0, 0.02, 0])
        addBox(matRackAccent, [1.96, 0.046, 0.8], [0, 0.024, 0])
        ;[-0.22, 0.22].forEach((z) => {
          addBox(matDarkSteel, [0.22, 0.04, 0.085], [0.46, 0.07, z])
          addCyl(matSteel, [0.46, 0.13, z - 0.04], [0.46, 0.13, z + 0.04], 0.022)
        })
      }

      if (type === 'squat') {
        ;[[-0.75, -0.45], [0.75, -0.45], [-0.75, 0.45], [0.75, 0.45]].forEach(([x, z]) => {
          addCyl(matDarkSteel, [x, 0, z], [x, 2.55, z], 0.045)
        })
        addCyl(matDarkSteel, [-0.75, 2.52, -0.45], [-0.75, 2.52, 0.45], 0.038)
        addCyl(matDarkSteel, [0.75, 2.52, -0.45], [0.75, 2.52, 0.45], 0.038)
        addCyl(matSteel, [-0.75, 2.52, 0.45], [0.75, 2.52, 0.45], 0.034)
        addCyl(matRackAccent, [-0.75, 0.85, -0.45], [-0.75, 0.85, 0.45], 0.03)
        addCyl(matRackAccent, [0.75, 0.85, -0.45], [0.75, 0.85, 0.45], 0.03)
        addBox(matDarkSteel, [1.8, 0.05, 1.4], [0, 0.025, 0])
        addPlateTree(-1.55, -0.35)
        barbellGroup = makeBarbell(2.05, matPlateSlate)
        dynamicProps.add(barbellGroup)
      }

      if (type === 'curl') {
        addBox(matDarkSteel, [1.25, 0.07, 0.42], [-1.35, 0.72, -0.2])
        addCyl(matDarkSteel, [-1.85, 0, -0.2], [-1.85, 0.75, -0.2], 0.038)
        addCyl(matDarkSteel, [-0.85, 0, -0.2], [-0.85, 0.75, -0.2], 0.038)
        ;[-1.65, -1.35, -1.05].forEach((x) => {
          const rackDb = makeDumbbell()
          rackDb.position.set(x, 0.82, -0.2)
          rackDb.rotation.y = Math.PI / 2
          rackDb.scale.setScalar(0.85)
          equipment.add(rackDb)
        })
        addBox(matRackAccent, [0.65, 0.06, 0.45], [0, 0.03, 0.2])
        dumbbellL = makeDumbbell()
        dumbbellR = makeDumbbell()
        dynamicProps.add(dumbbellL, dumbbellR)
      }

      if (type === 'pulldown') {
        addCyl(matDarkSteel, [-0.85, 0, -0.5], [-0.85, 2.75, -0.5], 0.05)
        addCyl(matDarkSteel, [0.85, 0, -0.5], [0.85, 2.75, -0.5], 0.05)
        addCyl(matDarkSteel, [-0.85, 2.75, -0.5], [0.85, 2.75, -0.5], 0.05)
        addCyl(matDarkSteel, [0, 2.75, -0.5], [0, 2.75, 0.15], 0.045)
        const pulley = addPart(equipment, new THREE.CylinderGeometry(0.1, 0.1, 0.04, 18), matRackAccent)
        pulley.rotation.z = Math.PI / 2
        pulley.position.set(0, 2.7, 0.1)
        addBox(matRackAccent, [0.55, 0.1, 0.45], [0, 0.62, 0.05])
        addCyl(matDarkSteel, [0, 0, 0.05], [0, 0.6, 0.05], 0.05)
        addCyl(matRackAccent, [-0.26, 0.92, 0.3], [0.26, 0.92, 0.3], 0.06)
        addCyl(matSteel, [-0.18, 0.1, -0.55], [-0.18, 2.35, -0.55], 0.018)
        addCyl(matSteel, [0.18, 0.1, -0.55], [0.18, 2.35, -0.55], 0.018)
        for (let i = 0; i < 4; i++) {
          addBox(matDarkSteel, [0.44, 0.075, 0.22], [0, 0.22 + i * 0.1, -0.55])
        }
        weightStackGroup = new THREE.Group()
        for (let i = 0; i < 4; i++) {
          const plate = addPart(weightStackGroup, new THREE.BoxGeometry(0.44, 0.075, 0.22), i === 0 ? matRackAccent : matPlateSlate)
          plate.position.set(0, i * 0.1, 0)
        }
        weightStackGroup.position.set(0, 0.65, -0.55)
        dynamicProps.add(weightStackGroup)
        pulldownBar = addPart(dynamicProps, new THREE.CylinderGeometry(0.025, 0.025, 1.35, 14), matSteel)
        pulldownBar.rotation.z = Math.PI / 2
        cableLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 8), matSteel)
        cableRight = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 8), matSteel)
        dynamicProps.add(cableLeft, cableRight)
      }

      if (type === 'bench') {
        addBox(matRackAccent, [1.42, 0.13, 0.44], [-0.12, 0.68, 0])
        addCyl(matDarkSteel, [-0.62, 0, 0], [-0.62, 0.65, 0], 0.045)
        addCyl(matDarkSteel, [0.38, 0, 0], [0.38, 0.65, 0], 0.045)
        addCyl(matDarkSteel, [0.58, 0, -0.58], [0.58, 1.68, -0.58], 0.042)
        addCyl(matDarkSteel, [0.58, 0, 0.58], [0.58, 1.68, 0.58], 0.042)
        addCyl(matRackAccent, [0.58, 1.08, -0.58], [0.58, 1.08, 0.58], 0.024)
        addPlateTree(-1.55, -0.55)
        barbellGroup = makeBarbell(1.85, matPlateSlate)
        dynamicProps.add(barbellGroup)
      }

      if (type === 'kettlebell') {
        addBox(matDarkSteel, [1.2, 0.035, 0.9], [0, 0.02, 0])
        addPlateTree(1.5, -0.35)
        kettlebellGroup = new THREE.Group()
        addPart(kettlebellGroup, new THREE.SphereGeometry(0.145, 20, 14), matDarkSteel)
        const handle = addPart(kettlebellGroup, new THREE.TorusGeometry(0.095, 0.024, 8, 18, Math.PI), matSteel, false)
        handle.position.y = 0.125
        dynamicProps.add(kettlebellGroup)
      }
    }
    rebuildEquipment(initialSceneRef.current.exercise)

    const vec = (p: [number, number, number]) => new THREE.Vector3(...p)
    const upVec = new THREE.Vector3(0, 1, 0)

    function moveSegment(name: string, from: [number, number, number], to: [number, number, number]) {
      const a = vec(from)
      const b = vec(to)
      const d = b.clone().sub(a)
      const len = Math.max(0.001, d.length())
      const mesh = limbs.get(name)!
      mesh.position.copy(a).add(b).multiplyScalar(0.5)
      mesh.scale.y = len
      mesh.quaternion.setFromUnitVectors(upVec, d.normalize())
    }

    function moveCable(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
      const d = to.clone().sub(from)
      const len = Math.max(0.001, d.length())
      mesh.position.copy(from).add(to).multiplyScalar(0.5)
      mesh.scale.y = len
      mesh.quaternion.setFromUnitVectors(upVec, d.normalize())
    }

    function pose(type: DemoExercise, t: number, nowMs: number) {
      const wave = 0.5 - 0.5 * Math.cos(t * Math.PI * 2)
      const breathe = Math.sin(nowMs * 0.0028) * 0.01

      let shL: [number, number, number], shR: [number, number, number]
      let elL: [number, number, number], elR: [number, number, number]
      let haL: [number, number, number], haR: [number, number, number]
      let hipL: [number, number, number], hipR: [number, number, number]
      let knL: [number, number, number], knR: [number, number, number]
      let ftL: [number, number, number], ftR: [number, number, number]
      let torsoPos: [number, number, number] = [0, 1.48, 0]
      let torsoRotZ = 0
      let torsoRotX = 0
      let headPos: [number, number, number] = [0, 2.0, 0]
      let headRotX = 0

      if (type === 'pushup') {
        const dip = wave * 0.24
        torsoPos = [0.02, 0.72 - dip * 0.85, 0]
        torsoRotZ = -Math.PI / 2 + 0.16
        headPos = [0.5, 0.87 - dip * 0.85, 0]
        headRotX = 0.3
        shL = [0.3, 0.8 - dip * 0.85, -0.2]
        shR = [0.3, 0.8 - dip * 0.85, 0.2]
        elL = [0.24, 0.45 - dip * 0.55, -0.34]
        elR = [0.24, 0.45 - dip * 0.55, 0.34]
        haL = [0.46, 0.15, -0.22]
        haR = [0.46, 0.15, 0.22]
        hipL = [-0.36, 0.58 - dip * 0.45, -0.14]
        hipR = [-0.36, 0.58 - dip * 0.45, 0.14]
        knL = [-0.72, 0.36 - dip * 0.2, -0.14]
        knR = [-0.72, 0.36 - dip * 0.2, 0.14]
        ftL = [-1.02, 0.09, -0.14]
        ftR = [-1.02, 0.09, 0.14]
      } else if (type === 'squat') {
        const drop = wave * 0.48
        torsoPos = [0, 1.48 - drop + breathe, -drop * 0.12]
        torsoRotX = drop * 0.32
        headPos = [0, 2.0 - drop + breathe, -drop * 0.04]
        shL = [-0.25, 1.72 - drop, -0.05]
        shR = [0.25, 1.72 - drop, -0.05]
        elL = [-0.46, 1.46 - drop, -0.12]
        elR = [0.46, 1.46 - drop, -0.12]
        haL = [-0.46, 1.78 - drop, -0.12]
        haR = [0.46, 1.78 - drop, -0.12]
        hipL = [-0.15, 1.12 - drop, -0.1 * drop]
        hipR = [0.15, 1.12 - drop, -0.1 * drop]
        knL = [-0.32, 0.62 - drop * 0.22, 0.28 * wave + 0.08]
        knR = [0.32, 0.62 - drop * 0.22, 0.28 * wave + 0.08]
        ftL = [-0.28, 0.07, 0.04]
        ftR = [0.28, 0.07, 0.04]
        if (barbellGroup) {
          barbellGroup.position.set(0, 1.78 - drop, -0.12)
          barbellGroup.rotation.set(0, 0, 0)
        }
      } else if (type === 'curl') {
        const lift = wave * 0.52
        torsoPos = [0, 1.48 + breathe, 0.2]
        headPos = [0, 2.0 + breathe, 0.2]
        shL = [-0.26, 1.72, 0.2]
        shR = [0.26, 1.72, 0.2]
        elL = [-0.33, 1.32, 0.23]
        elR = [0.33, 1.32, 0.23]
        haL = [-0.33, 1.05 + lift, 0.42 + Math.sin(wave * Math.PI) * 0.14]
        haR = [0.33, 1.05 + lift, 0.42 + Math.sin(wave * Math.PI) * 0.14]
        hipL = [-0.14, 1.08, 0.2]
        hipR = [0.14, 1.08, 0.2]
        knL = [-0.17, 0.58, 0.22]
        knR = [0.17, 0.58, 0.22]
        ftL = [-0.19, 0.07, 0.26]
        ftR = [0.19, 0.07, 0.26]
        if (dumbbellL && dumbbellR) {
          dumbbellL.position.set(...haL)
          dumbbellR.position.set(...haR)
          dumbbellL.rotation.set(0, Math.PI / 2, 0)
          dumbbellR.rotation.set(0, Math.PI / 2, 0)
        }
      } else if (type === 'pulldown') {
        const pull = wave * 0.58
        torsoPos = [0, 1.12 + breathe, 0.05]
        torsoRotX = -0.12
        headPos = [0, 1.64 + breathe, 0.02]
        shL = [-0.26, 1.38, 0.02]
        shR = [0.26, 1.38, 0.02]
        elL = [-0.52 + wave * 0.14, 1.88 - pull * 0.72, 0.08]
        elR = [0.52 - wave * 0.14, 1.88 - pull * 0.72, 0.08]
        haL = [-0.54, 2.34 - pull, 0.1]
        haR = [0.54, 2.34 - pull, 0.1]
        hipL = [-0.15, 0.78, 0.06]
        hipR = [0.15, 0.78, 0.06]
        knL = [-0.22, 0.72, 0.4]
        knR = [0.22, 0.72, 0.4]
        ftL = [-0.22, 0.16, 0.42]
        ftR = [0.22, 0.16, 0.42]
        if (pulldownBar && cableLeft && cableRight && weightStackGroup) {
          const barY = 2.34 - pull
          pulldownBar.position.set(0, barY, 0.1)
          moveCable(cableLeft, new THREE.Vector3(0, 2.7, 0.1), new THREE.Vector3(0, barY, 0.1))
          moveCable(cableRight, new THREE.Vector3(0, 2.7, -0.55), new THREE.Vector3(0, 0.95 + pull * 0.65, -0.55))
          weightStackGroup.position.y = 0.65 + pull * 0.65
        }
      } else if (type === 'bench') {
        const press = wave * 0.44
        torsoPos = [-0.08, 0.84, 0]
        torsoRotZ = -Math.PI / 2
        headPos = [0.36, 0.88, 0]
        shL = [0.14, 0.92, -0.2]
        shR = [0.14, 0.92, 0.2]
        elL = [0.12, 0.94 + press * 0.55, -0.44 + press * 0.14]
        elR = [0.12, 0.94 + press * 0.55, 0.44 - press * 0.14]
        haL = [0.16, 1.16 + press, -0.34]
        haR = [0.16, 1.16 + press, 0.34]
        hipL = [-0.46, 0.82, -0.14]
        hipR = [-0.46, 0.82, 0.14]
        knL = [-0.78, 0.74, -0.18]
        knR = [-0.78, 0.74, 0.18]
        ftL = [-0.84, 0.14, -0.2]
        ftR = [-0.84, 0.14, 0.2]
        if (barbellGroup) {
          barbellGroup.position.set(0.16, 1.18 + press, 0)
          barbellGroup.rotation.set(0, Math.PI / 2, 0)
        }
      } else {
        const drop = wave * 0.42
        torsoPos = [0, 1.48 - drop + breathe, 0]
        headPos = [0, 2.0 - drop + breathe, 0]
        shL = [-0.25, 1.72 - drop, 0]
        shR = [0.25, 1.72 - drop, 0]
        elL = [-0.32, 1.38 - drop * 0.8, 0.22]
        elR = [0.32, 1.38 - drop * 0.8, 0.22]
        haL = [-0.1, 1.32 - drop * 0.55 + (1 - wave) * 0.2, 0.36]
        haR = [0.1, 1.32 - drop * 0.55 + (1 - wave) * 0.2, 0.36]
        hipL = [-0.15, 1.12 - drop, 0]
        hipR = [0.15, 1.12 - drop, 0]
        knL = [-0.32, 0.62 - drop * 0.22, 0.25 * wave + 0.08]
        knR = [0.32, 0.62 - drop * 0.22, 0.25 * wave + 0.08]
        ftL = [-0.28, 0.07, 0.04]
        ftR = [0.28, 0.07, 0.04]
        if (kettlebellGroup) kettlebellGroup.position.set(0, haL[1] - 0.12, 0.38)
      }

      torsoGroup.position.set(...torsoPos)
      torsoGroup.rotation.set(torsoRotX, 0, torsoRotZ)
      headGroup.position.set(...headPos)
      headGroup.rotation.set(headRotX, Math.sin(nowMs * 0.0012) * 0.05, 0)

      const pairs: [string, [number, number, number], [number, number, number]][] = [
        ['upperL', shL, elL],
        ['upperR', shR, elR],
        ['foreL', elL, haL],
        ['foreR', elR, haR],
        ['thighL', hipL, knL],
        ['thighR', hipR, knR],
        ['shinL', knL, ftL],
        ['shinR', knR, ftR],
      ]
      pairs.forEach(([name, a, b]) => moveSegment(name, a, b))

      const jointCoords: Record<string, [number, number, number]> = {
        shoulderL: shL, shoulderR: shR, elbowL: elL, elbowR: elR,
        handL: haL, handR: haR, hipL, hipR, kneeL: knL, kneeR: knR,
      }
      Object.entries(jointCoords).forEach(([n, p]) => {
        joints.get(n)!.position.set(...p)
      })
      footL.position.set(ftL[0], ftL[1], ftL[2] + 0.05)
      footR.position.set(ftR[0], ftR[1], ftR[2] + 0.05)
    }

    const backdrop = new THREE.Group()
    scene.add(backdrop)
    const createBackdrop = (mode: TrainingEnvironment, themeId: CoachAvatar) => {
      backdrop.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          mats.forEach((mat) => mat.dispose())
        }
      })
      backdrop.clear()
      const bMat = (color: string, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness })
      if (mode === 'nature') {
        scene.background = new THREE.Color('#dceae2')
        scene.fog = new THREE.Fog('#dceae2', 12, 26)
        floorMat.color.set('#587a67')
        grid.visible = false
        haloMat.opacity = 0.3
      } else if (mode === 'home') {
        scene.background = new THREE.Color('#eaede8')
        scene.fog = new THREE.Fog('#eaede8', 12, 26)
        floorMat.color.set('#c4beb3')
        grid.visible = false
        haloMat.opacity = 0.34
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), bMat('#dfe5df'))
        wall.position.set(0, 2.5, -3.7)
        backdrop.add(wall)
      } else {
        const theme = STUDIO_THEMES[themeId]
        scene.background = new THREE.Color(theme.stageBg)
        scene.fog = new THREE.Fog(theme.stageBg, 10, 24)
        floorMat.color.set(theme.floorColor)
        grid.visible = true
        haloMat.opacity = 0.45
        for (let i = 0; i < 4; i++) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), new THREE.MeshBasicMaterial({ color: theme.joint, transparent: true, opacity: 0.45 }))
          beam.position.set(-2.4 + i * 1.6, 0.82, -3.0)
          backdrop.add(beam)
        }
      }
    }

    applyTheme(initialSceneRef.current.avatar, initialSceneRef.current.environment)
    createBackdrop(initialSceneRef.current.environment, initialSceneRef.current.avatar)
    scene.userData.environment = initialSceneRef.current.environment
    scene.userData.avatar = initialSceneRef.current.avatar
    equipment.userData.exercise = initialSceneRef.current.exercise

    const resize = () => {
      const w = host.clientWidth
      const h = host.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    let frame = 0
    let elapsed = 0
    let last = performance.now()
    let orbit = 0.527
    let radius = 7.9
    let dragX: number | null = null
    const target = new THREE.Vector3(0, 1.2, 0)
    const updateOrbit = () => {
      camera.position.set(Math.sin(orbit) * radius, 3.0, Math.cos(orbit) * radius)
      camera.lookAt(target)
    }
    const pointerDown = (event: PointerEvent) => {
      dragX = event.clientX
      ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    }
    const pointerMove = (event: PointerEvent) => {
      if (dragX === null) return
      orbit -= (event.clientX - dragX) * 0.008
      dragX = event.clientX
      updateOrbit()
    }
    const pointerUp = () => { dragX = null }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      radius = Math.max(5.5, Math.min(11.5, radius + event.deltaY * 0.008))
      updateOrbit()
    }

    renderer.domElement.addEventListener('pointerdown', pointerDown)
    renderer.domElement.addEventListener('pointermove', pointerMove)
    renderer.domElement.addEventListener('pointerup', pointerUp)
    renderer.domElement.addEventListener('pointercancel', pointerUp)
    renderer.domElement.addEventListener('wheel', wheel, { passive: false })
    updateOrbit()

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const delta = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = stateRef.current

      if (s.exercise !== equipment.userData.exercise) {
        rebuildEquipment(s.exercise)
        equipment.userData.exercise = s.exercise
        orbit = s.exercise === 'pushup' || s.exercise === 'bench' ? 0.78 : 0.527
        updateOrbit()
      }
      if (scene.userData.environment !== s.environment || scene.userData.avatar !== s.avatar) {
        applyTheme(s.avatar, s.environment)
        createBackdrop(s.environment, s.avatar)
        scene.userData.environment = s.environment
        scene.userData.avatar = s.avatar
      }

      const hScale = Math.max(0.9, Math.min(1.12, (s.heightCm ?? 170) / 170))
      const wScale = s.weightKg ? Math.max(0.92, Math.min(1.08, 0.94 + (s.weightKg / 70) * 0.06)) : 1
      coach.scale.set(wScale, hScale, wScale)

      if (s.playing) elapsed += delta * 0.72
      const loop = (elapsed % 2.8) / 2.8
      pose(s.exercise, s.playing ? loop : Math.min(1, Math.max(0, s.phase)), now)
      updateMuscleHighlight(s.exercise, s.avatar, now)
      halo.rotation.z += delta * 0.22

      renderer.render(scene, camera)
    }

    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', pointerDown)
      renderer.domElement.removeEventListener('pointermove', pointerMove)
      renderer.domElement.removeEventListener('pointerup', pointerUp)
      renderer.domElement.removeEventListener('pointercancel', pointerUp)
      renderer.domElement.removeEventListener('wheel', wheel)
      renderer.dispose()
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement)
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
          mats.forEach((m) => m.dispose())
        }
      })
    }
  }, [])

  return (
    <div className="trainer3d-view" ref={hostRef} aria-label="Interactive 3D biomechanics exercise studio">
      <div className="trainer3d-brand">
        <span className="trainer3d-avatar">◆</span>
        <span>
          <b>{STUDIO_THEMES[avatar].label}</b>
          <small>{STUDIO_THEMES[avatar].subtitle}</small>
        </span>
      </div>
      <div className="trainer3d-controls">
        <span>
          <i /> ACTIVE MUSCLE TELEMETRY
        </span>
        <span>DRAG TO ORBIT · SCROLL TO ZOOM</span>
      </div>
    </div>
  )
}
