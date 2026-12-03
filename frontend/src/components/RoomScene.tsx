import type { RefObject } from 'react'
import roomBg from '../assets/room.jpg'
import type { MigOutfitId } from '../game/migMascot'
import type { PetRoomController } from '../game/usePetRoom'
import { PetSprite } from './PetSprite'

type RoomSceneProps = {
  sleeping?: boolean
  sleepLabel?: string | null
  lowNeeds?: boolean
  room: PetRoomController
  stageRef: RefObject<HTMLDivElement | null>
  outfit?: MigOutfitId
  /** Mig's current line, shown as a speech bubble in the corner. */
  speech?: string
}

export function RoomScene({
  sleeping = false,
  sleepLabel = null,
  lowNeeds = false,
  room,
  stageRef,
  outfit = 'hoodie',
  speech,
}: RoomSceneProps) {
  const washing = room.activity.kind === 'washing'
  const washScrubbing = washing && room.washPose !== 'happy'
  const playing = room.playing
  const playAiming = room.playAiming
  const feeding = room.feeding
  const feedAiming = room.feedAiming
  const cleaning = room.cleaning

  return (
    <section className="room-scene" aria-label="Комната питомца">
      <div className="room-scene__frame">
        <div
          ref={stageRef}
          className={[
            'room-scene__stage',
            sleeping ? 'is-sleeping' : '',
            washScrubbing ? 'is-washing' : '',
            playing ? 'is-playing' : '',
            feeding ? 'is-feeding' : '',
            cleaning ? 'is-cleaning' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <img
            className="room-scene__bg"
            src={roomBg}
            alt=""
            draggable={false}
          />

          <div className="room-scene__pet-layer is-centered">
            <PetSprite
              activity={room.activity}
              sleeping={
                room.activity.kind === 'sleeping' ||
                (sleeping &&
                  room.activity.kind !== 'feeding' &&
                  room.activity.kind !== 'washing' &&
                  room.activity.kind !== 'playing' &&
                  room.activity.kind !== 'cleaning' &&
                  room.activity.kind !== 'heading_to_bed' &&
                  room.activity.kind !== 'petting')
              }
              lowNeeds={lowNeeds}
              facing={1}
              hearts={room.hearts}
              foamSpots={room.foamSpots}
              strokeFrame={room.strokeFrame}
              sleepFrame={room.sleepFrame}
              playFrame={room.playFrame}
              feedFrame={room.feedFrame}
              cleanPose={room.cleanPose}
              washPose={room.washPose}
              outfit={outfit}
              onPointerDown={
                washScrubbing
                  ? room.onWashPointerDown
                  : playing || feeding || cleaning
                    ? undefined
                    : room.onPetPointerDown
              }
              onPointerMove={
                washScrubbing ? room.onWashPointerMove : room.onPetPointerMove
              }
              onPointerUp={
                washScrubbing ? room.onWashPointerUp : room.onPetPointerUp
              }
              onPointerCancel={
                washScrubbing ? room.onWashPointerUp : room.onPetPointerCancel
              }
            />
          </div>

          {room.bowlPos ? (
            <button
              type="button"
              className={[
                'room-scene__bowl',
                room.bowlDragging ? 'is-dragging' : '',
                feedAiming ? 'is-interactive' : '',
                room.feedFrame === 2 &&
                room.activity.kind === 'feeding' &&
                room.activity.phase === 'eat'
                  ? 'is-under-muzzle'
                  : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={
                feedAiming ? 'Миска — перетащите к котёнку' : 'Миска с едой'
              }
              style={{
                left: `${room.bowlPos.x * 100}%`,
                top: `${room.bowlPos.y * 100}%`,
                zIndex: 2,
              }}
              onPointerDown={feedAiming ? room.onBowlPointerDown : undefined}
              onPointerMove={feedAiming ? room.onBowlPointerMove : undefined}
              onPointerUp={feedAiming ? room.onBowlPointerUp : undefined}
              onPointerCancel={
                feedAiming ? room.onBowlPointerCancel : undefined
              }
            />
          ) : null}

          {feedAiming ? (
            <p className="room-scene__play-hint room-scene__play-hint--float" aria-live="polite">
              Перетащи миску к котёнку
            </p>
          ) : null}

          {cleaning
            ? room.scraps
                .filter((scrap) => !scrap.collected)
                .map((scrap) => (
                  <button
                    key={scrap.id}
                    type="button"
                    className={[
                      'room-scene__scrap',
                      room.selectedScrapId === scrap.id ? 'is-selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={`Бумажка ${scrap.id}`}
                    aria-pressed={room.selectedScrapId === scrap.id}
                    style={{
                      left: `${scrap.pos.x * 100}%`,
                      top: `${scrap.pos.y * 100}%`,
                      zIndex: 2,
                    }}
                    onPointerDown={(event) =>
                      room.onScrapPointerDown(event, scrap.id)
                    }
                    onPointerMove={room.onScrapPointerMove}
                    onPointerUp={room.onScrapPointerUp}
                    onPointerCancel={room.onScrapPointerCancel}
                  />
                ))
            : null}

          {cleaning ? (
            <button
              type="button"
              className="room-scene__basket"
              aria-label="Корзина для бумажек"
              style={{
                left: `${room.basketPos.x * 100}%`,
                top: `${room.basketPos.y * 100}%`,
                zIndex: 2,
              }}
              onClick={room.onBasketActivate}
            />
          ) : null}

          {cleaning &&
          room.activity.kind === 'cleaning' &&
          room.activity.phase === 'tidy' ? (
            <p className="room-scene__play-hint room-scene__play-hint--float" aria-live="polite">
              В корзине {room.cleanProgress} из 3
            </p>
          ) : null}

          {room.yarnPos ? (
            <button
              type="button"
              className={[
                'room-scene__yarn',
                room.yarnDragging ? 'is-dragging' : '',
                playAiming ? 'is-interactive' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-label={
                playAiming
                  ? 'Клубок пряжи — перетащите к котёнку'
                  : 'Клубок пряжи'
              }
              style={{
                left: `${room.yarnPos.x * 100}%`,
                top: `${room.yarnPos.y * 100}%`,
                zIndex: 2,
              }}
              onPointerDown={playAiming ? room.onYarnPointerDown : undefined}
              onPointerMove={playAiming ? room.onYarnPointerMove : undefined}
              onPointerUp={playAiming ? room.onYarnPointerUp : undefined}
              onPointerCancel={
                playAiming ? room.onYarnPointerCancel : undefined
              }
            />
          ) : null}

          {playAiming ? (
            <p className="room-scene__play-hint room-scene__play-hint--float" aria-live="polite">
              Перетащи клубок к котёнку
            </p>
          ) : null}

          {washScrubbing ? (
            <div
              className="room-scene__wash-layer"
              onPointerDown={room.onWashPointerDown}
              onPointerMove={room.onWashPointerMove}
              onPointerUp={room.onWashPointerUp}
              onPointerCancel={room.onWashPointerUp}
              style={{ touchAction: 'none' }}
            >
              <p className="room-scene__wash-hint">
                Проведи губкой по котёнку
              </p>
              <div
                className="room-scene__wash-bar"
                role="progressbar"
                aria-label="Прогресс мытья"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(room.washProgress * 100)}
              >
                <div
                  className="room-scene__wash-fill"
                  style={{ width: `${room.washProgress * 100}%` }}
                />
              </div>
              {room.spongePos ? (
                <span
                  className="room-scene__sponge"
                  aria-hidden="true"
                  style={{
                    left: `${room.spongePos.x}%`,
                    top: `${room.spongePos.y}%`,
                  }}
                />
              ) : null}
            </div>
          ) : null}

          {sleeping || room.activity.kind === 'sleeping' ? (
            <div className="room-scene__sleep-veil" aria-hidden="true" />
          ) : null}
          {speech ? (
            <p className="room-scene__speech" aria-hidden="true">
              {speech}
            </p>
          ) : null}
          {(sleeping || room.activity.kind === 'sleeping') && sleepLabel ? (
            <p className="room-scene__sleep-timer" aria-live="polite">
              Сон · {sleepLabel}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
